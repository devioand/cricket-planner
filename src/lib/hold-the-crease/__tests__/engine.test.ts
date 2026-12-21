import {
  addShot,
  capReached,
  deriveAwards,
  deriveView,
  endInnings,
  formatClock,
  pauseClock,
  reopenInnings,
  resumeClock,
  roundOrder,
  setHowOut,
  shuffle,
  startInnings,
  undoShot,
  cancelInnings,
} from "../engine";
import type { CreaseSession } from "../types";

const S = 1000;

function session(over: Partial<CreaseSession> = {}): CreaseSession {
  return {
    id: "t",
    name: "Test",
    players: ["Ali", "Bilal", "Sara"],
    order: ["Ali", "Bilal", "Sara"],
    rounds: 1,
    capSeconds: null,
    runBonusSeconds: 0,
    leaderBatsLast: true,
    innings: [],
    createdAt: "2026-12-21T00:00:00Z",
    ...over,
  };
}

/** Bat `player`'s next innings for `secs` seconds starting at `t0`. */
function bat(s: CreaseSession, t0: number, secs: number): CreaseSession {
  return endInnings(startInnings(s, t0), t0 + secs * S);
}

describe("clock", () => {
  it("runs from timestamps and excludes pauses", () => {
    let s = startInnings(session(), 0);
    expect(deriveView(s, 10 * S).currentMs).toBe(10 * S);
    s = pauseClock(s, 10 * S);
    expect(deriveView(s, 40 * S).currentMs).toBe(10 * S); // frozen
    expect(deriveView(s, 40 * S).paused).toBe(true);
    s = resumeClock(s, 40 * S);
    expect(deriveView(s, 45 * S).currentMs).toBe(15 * S);
    expect(deriveView(s, 45 * S).paused).toBe(false);
  });

  it("closes an open pause when the batter is out", () => {
    let s = startInnings(session(), 0);
    s = pauseClock(s, 20 * S);
    s = endInnings(s, 50 * S);
    expect(s.innings[0].pauses[0].to).toBe(50 * S);
    expect(deriveView(s, 999 * S).standings[0].timeMs).toBe(20 * S);
  });

  it("formats m:ss and h:mm:ss", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(278_900)).toBe("4:38");
    expect(formatClock(3_725_000)).toBe("1:02:05");
  });
});

describe("flow and standings", () => {
  it("walks the batting order, then finishes with the longest stay as champion", () => {
    let s = session();
    expect(deriveView(s, 0)).toMatchObject({ phase: "ready", batter: "Ali", round: 1 });
    s = bat(s, 0, 60);
    expect(deriveView(s, 0).batter).toBe("Bilal");
    s = bat(s, 100 * S, 90);
    s = bat(s, 300 * S, 30);
    const v = deriveView(s, 999 * S);
    expect(v.phase).toBe("done");
    expect(v.champion).toBe("Bilal");
    expect(v.standings.map((r) => r.player)).toEqual(["Bilal", "Ali", "Sara"]);
  });

  it("sets the target for the batter to beat the leader", () => {
    let s = bat(session(), 0, 60); // Ali 1:00
    const ready = deriveView(s, 0);
    expect(ready.batter).toBe("Bilal");
    expect(ready.targetMs).toBe(60 * S);
    expect(ready.chasing).toBe("Ali");
    s = startInnings(s, 100 * S);
    const live = deriveView(s, 130 * S);
    expect(live.currentMs).toBe(30 * S);
    expect(live.targetMs! - live.currentScoreMs).toBe(30 * S); // 0:30 to go
  });

  it("flips the order so the leader bats last in round 2", () => {
    let s = session({ rounds: 2 });
    s = bat(s, 0, 90); // Ali
    s = bat(s, 0, 30); // Bilal
    s = bat(s, 0, 60); // Sara
    expect(roundOrder(s, 2)).toEqual(["Bilal", "Sara", "Ali"]);
    expect(deriveView(s, 0)).toMatchObject({ round: 2, batter: "Bilal" });
  });

  it("keeps the drawn order when leader-bats-last is off", () => {
    let s = session({ rounds: 2, leaderBatsLast: false });
    s = bat(bat(bat(s, 0, 90), 0, 30), 0, 60);
    expect(roundOrder(s, 2)).toEqual(["Ali", "Bilal", "Sara"]);
  });

  it("adds run bonus seconds to the score", () => {
    let s = startInnings(session({ runBonusSeconds: 3 }), 0);
    s = addShot(addShot(addShot(s, 4), 0), 6);
    const v = deriveView(s, 10 * S);
    expect(v.currentMs).toBe(10 * S);
    expect(v.currentScoreMs).toBe(10 * S + 10 * 3 * S);
    s = undoShot(s);
    expect(deriveView(s, 10 * S).currentScoreMs).toBe(10 * S + 4 * 3 * S);
  });

  it("breaks a time tie on runs, and reports a full tie as shared", () => {
    let s = session({ players: ["Ali", "Bilal"], order: ["Ali", "Bilal"] });
    s = startInnings(s, 0);
    s = endInnings(addShot(s, 1), 60 * S);
    s = startInnings(s, 0);
    s = endInnings(addShot(s, 4), 60 * S);
    expect(deriveView(s, 0).champion).toBe("Bilal");

    let t = session({ players: ["Ali", "Bilal"], order: ["Ali", "Bilal"] });
    t = bat(bat(t, 0, 60), 0, 60);
    const v = deriveView(t, 0);
    expect(v.champion).toBe("Ali");
    expect(v.coChampions).toEqual(["Bilal"]);
  });
});

describe("cap and undo", () => {
  it("detects the cap and stamps the end at the cap", () => {
    let s = startInnings(session({ capSeconds: 60 }), 0);
    expect(capReached(s, 59 * S)).toBe(false);
    expect(capReached(s, 60 * S)).toBe(true);
    s = endInnings(s, 62 * S, { carriedBat: true });
    expect(s.innings[0].carriedBat).toBe(true);
    expect(s.innings[0].endedAt).toBe(60 * S);
    expect(deriveView(s, 0).standings[0].timeMs).toBe(60 * S);
  });

  it("undoing an out puts the batter back in without counting the gap", () => {
    let s = startInnings(session(), 0);
    s = endInnings(s, 30 * S, { howOut: "caught" });
    s = reopenInnings(s, 50 * S);
    const v = deriveView(s, 60 * S);
    expect(v.phase).toBe("batting");
    expect(v.currentMs).toBe(40 * S); // 30 before + 10 after, gap excluded
  });

  it("records how out, and cancels an accidental start", () => {
    let s = endInnings(startInnings(session(), 0), 5 * S);
    s = setHowOut(s, "bowled");
    expect(s.innings[0].howOut).toBe("bowled");
    const started = startInnings(s, 10 * S);
    expect(cancelInnings(started).innings).toHaveLength(1);
  });
});

describe("awards and shuffle", () => {
  it("names most runs, longest stay, quickest out and carried the bat", () => {
    let s = session({ capSeconds: 120 });
    s = startInnings(s, 0);
    s = endInnings(addShot(addShot(s, 6), 4), 120 * S, { carriedBat: true }); // Ali carries
    s = endInnings(addShot(startInnings(s, 0), 1), 9 * S); // Bilal quick out
    s = bat(s, 0, 80); // Sara
    const a = deriveAwards(s);
    expect(a.mostRuns).toEqual({ player: "Ali", runs: 10 });
    expect(a.longestStay).toEqual({ player: "Ali", ms: 120 * S });
    expect(a.quickestOut).toEqual({ player: "Bilal", ms: 9 * S });
    expect(a.carriedBat).toEqual(["Ali"]);
  });

  it("shuffles to a permutation", () => {
    let i = 0;
    const seq = [0.9, 0.1, 0.5];
    const out = shuffle(["a", "b", "c", "d"], () => seq[i++ % seq.length]);
    expect([...out].sort()).toEqual(["a", "b", "c", "d"]);
  });
});
