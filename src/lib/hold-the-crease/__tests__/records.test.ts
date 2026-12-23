import { CreaseStore } from "../crease-store";
import { parseSession } from "../parse";
import { brokenRecords, deriveRecords, isFinished } from "../records";
import type { CreaseSession } from "../types";

const S = 1000;
/** A finished one-round game; each entry is [player, seconds, runs]. */
function game(id: string, at: number, rows: [string, number, number?][]): CreaseSession {
  const players = rows.map((r) => r[0]);
  return {
    id, name: "G", players, order: players, rounds: 1, capSeconds: null,
    runBonusSeconds: 0, leaderBatsLast: true, createdAt: "2026-12-01T00:00:00Z",
    innings: rows.map(([player, secs, runs]) => ({
      player, round: 1, startedAt: at * S, endedAt: (at + secs) * S,
      pauses: [], shots: runs ? [runs] : [], howOut: null, carriedBat: false,
    })),
  };
}

describe("records", () => {
  const g1 = game("g1", 1000, [["Ali", 60, 4], ["Bilal", 30]]);
  const g2 = game("g2", 5000, [["ali", 90], ["Sara", 20, 6]]);

  it("builds careers across games, merging spellings of one name", () => {
    const r = deriveRecords([g2, g1]);
    expect(r.careers[0]).toMatchObject({
      player: "ali", games: 2, titles: 2, timeMs: 150 * S, bestMs: 90 * S,
    });
    expect(r.longestStay).toEqual({ player: "ali", value: 90 * S, gameId: "g2" });
    expect(r.mostRuns).toMatchObject({ player: "Sara", value: 6 });
    expect(r.quickestOut).toMatchObject({ player: "Sara", value: 20 * S });
  });

  it("names the reigning champion and counts title defences", () => {
    expect(deriveRecords([g1, g2]).reigning).toEqual({
      players: ["ali"], gameId: "g2", defences: 1,
    });
    expect(deriveRecords([]).reigning).toBeNull();
  });

  it("ignores unfinished games", () => {
    const open = { ...g2, innings: g2.innings.slice(0, 1) };
    expect(isFinished(open)).toBe(false);
    expect(deriveRecords([g1, open]).careers).toHaveLength(2);
  });

  it("reports broken records, but not for the first game or on a tie", () => {
    expect(brokenRecords(g1, [g1])).toEqual([]);
    expect(brokenRecords(g2, [g1, g2])).toEqual(["longest-stay", "biggest-total", "most-runs"]);
    expect(brokenRecords(game("g3", 9000, [["Ali", 90], ["Bilal", 1]]), [g1, g2])).toEqual([]);
  });
});

describe("parseSession", () => {
  const ok = game("g1", 1000, [["Ali", 60, 4], ["Bilal", 30]]);
  it("round-trips a real session and drops unknown keys", () => {
    expect(parseSession(JSON.parse(JSON.stringify({ ...ok, evil: 1 })))).toEqual(ok);
  });
  it("rejects malformed input", () => {
    expect(parseSession(null)).toBeNull();
    expect(parseSession({ ...ok, players: ["Ali"] })).toBeNull();
    expect(parseSession({ ...ok, id: "a/b" })).toBeNull();
    expect(parseSession({ ...ok, innings: [{ ...ok.innings[0], player: "X" }] })).toBeNull();
    expect(parseSession({ ...ok, innings: [{ ...ok.innings[0], endedAt: 1 }] })).toBeNull();
  });
});

describe("CreaseStore history", () => {
  beforeEach(() => window.localStorage.clear());
  const create = () =>
    CreaseStore.create({
      name: "G", players: ["Ali", "Bilal"], order: ["Ali", "Bilal"], rounds: 1,
      capSeconds: null, runBonusSeconds: 0, leaderBatsLast: true,
    });

  it("keeps the old game when a rematch starts", () => {
    const store = new CreaseStore(create());
    store.start(0); store.out(5 * S);
    store.start(10 * S); store.out(12 * S);
    const old = store.getSnapshot();
    const next = store.rematch();
    expect(next.id).not.toBe(old.id);
    expect(next.innings).toEqual([]);
    expect(CreaseStore.load(old.id)!.innings).toHaveLength(2);
    expect(CreaseStore.listLocal()).toHaveLength(2);
  });

  it("lists games only, and tracks what's been saved to the account", () => {
    window.localStorage.setItem("cricket-planner:crease:muted", "1");
    const s = create();
    expect(CreaseStore.listLocal().map((x) => x.id)).toEqual([s.id]);
    expect(CreaseStore.isSynced(s.id)).toBe(false);
    CreaseStore.markSynced(s.id);
    expect(CreaseStore.isSynced(s.id)).toBe(true);
    CreaseStore.remove(s.id);
    expect(CreaseStore.listLocal()).toEqual([]);
  });
});
