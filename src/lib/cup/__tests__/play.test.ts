// A whole game, the way the screens drive it: build, toss, balls, confirm, fix.
import * as engine from "@/contexts/tournament-context/engine";
import type { Match, TournamentState } from "@/contexts/tournament-context/types";
import { buildGame, type GameSetup } from "../build";
import { matchName, nextMatch, orderedMatches, outcome, resultLine, sideText, thisOver, viewMatch } from "../match-day";

const setup = (over: Partial<GameSetup> = {}): GameSetup => ({
  kind: "cup", sides: [["Ali"], ["Sara"], ["Omar"], ["Zed"]], overs: 1, wickets: 2,
  trophy: { shape: "classic", metal: "gold" }, playoffFormat: "final-only", playoffConfig: null, ...over,
});
const build = (over?: Partial<GameSetup>) => buildGame(setup(over)) as TournamentState;
const find = (s: TournamentState, id: string) => s.matches.find((m) => m.id === id) as Match;

/** Toss (team1 bats first), type both totals in, confirm. */
function play(s: TournamentState, m: Match, runs1: number, runs2: number, tieBreak?: string) {
  s = engine.startMatch(s, m.id);
  s = engine.setMatchToss(s, m.id, m.team1, "bat");
  s = engine.enterTotal(s, m.id, { runs: runs1, wickets: 0, overs: 1 });
  s = engine.setSecondInnings(s, m.id, true);
  s = engine.enterTotal(s, m.id, { runs: runs2, wickets: 1, overs: 1 });
  return engine.completeMatch(s, m.id, tieBreak).state;
}
/** Play until a champion, earlier-listed team always winning. */
function playOut(s: TournamentState) {
  for (let i = 0; i < 99; i++) {
    const m = engine.getTournamentWinner(s) ? null : nextMatch(s);
    if (!m) break;
    const first = s.teams.indexOf(m.team1) < s.teams.indexOf(m.team2);
    s = play(s, m, first ? 10 : 5, first ? 5 : 10);
  }
  return s;
}

it("plays five solo players down to one champion", () => {
  let s = build({ sides: ["A", "B", "C", "D", "E"].map((p) => [p]) });
  expect(orderedMatches(s)).toHaveLength(11);
  const final = orderedMatches(s)[10];
  expect(sideText(s, final, 1)).toBe("1st in the table");
  s = playOut(s);
  expect(engine.getTournamentWinner(s)).toBe("A");
  expect(nextMatch(s)).toBeNull();
});

it("keeps the players of each pair, and can play everyone twice", () => {
  const s = build({ sides: [["A", "B"], ["C", "D"], ["E", "F"]], twice: true, playoffFormat: "none" });
  expect(s.matches).toHaveLength(6);
  expect(s.members?.["A + B"]).toEqual(["A", "B"]);
  expect(matchName(s, s.matches[0])).toBe("Match 1 of 6");
  expect(buildGame(setup({ sides: [["A"], ["B"]] }))).toBeNull();
});

it("scores ball by ball, ends the innings at the limit, and undoes a ball", () => {
  let s = build();
  const id = (nextMatch(s) as Match).id;
  s = engine.setMatchToss(engine.startMatch(s, id), id, find(s, id).team1, "bat");
  s = engine.scoreBall(s, id, { kind: "runs", runs: 4 });
  s = engine.scoreBall(s, id, { kind: "wide" });
  s = engine.scoreBall(s, id, { kind: "wicket" });
  expect(viewMatch(find(s, id)).score).toEqual({ runs: 5, wickets: 1, overs: 0.2 });
  expect(thisOver(find(s, id))).toEqual(["4", "Wd", "W"]);

  s = engine.scoreBall(s, id, { kind: "wicket" });
  expect(viewMatch(find(s, id)).over).toBe("all-out");
  expect(find(s, id).result?.team1Innings?.isAllOut).toBe(true);
  const ended = s;
  expect(engine.scoreBall(s, id, { kind: "runs", runs: 6 })).toBe(ended); // no accidental runs
  s = engine.undoBall(s, id);
  expect(viewMatch(find(s, id))).toMatchObject({ over: null, score: { runs: 5, wickets: 1 } });

  s = engine.setSecondInnings(s, id, true);
  expect(engine.undoBall(s, id)).toBe(s); // never reaches back into the first innings
  s = engine.scoreBall(s, id, { kind: "runs", runs: 6 });
  expect(viewMatch(find(s, id))).toMatchObject({ target: 6, over: "target", runsNeeded: 0 });
  expect(outcome(find(s, id)).line).toMatch(/wins by 2 wickets$/);
});

it("needs a tie-break in a knockout but not in the group", () => {
  let s = build({ sides: [["A"], ["B"], ["C"]] });
  s = play(s, s.matches[0], 7, 7);
  expect(resultLine(s.matches[0])).toBe("Match tied");
  while (!nextMatch(s)?.isPlayoff) s = play(s, nextMatch(s) as Match, 9, 3);
  const final = nextMatch(s) as Match;
  const level = play(s, final, 8, 8);
  expect(find(level, final.id).status).toBe("in-progress");
  s = engine.completeMatch(level, final.id, final.team2).state;
  expect(engine.getTournamentWinner(s)).toBe(final.team2);
  expect(resultLine(find(s, final.id))).toBe(`Tied, ${final.team2} won the tie-break`);
});

it("fixes the last group match: the table and the final follow", () => {
  let s = build({ sides: [["A"], ["B"], ["C"]] });
  while (!nextMatch(s)?.isPlayoff) s = play(s, nextMatch(s) as Match, 9, 3);
  const last = orderedMatches(s)[2];
  const final = orderedMatches(s)[3];
  expect(engine.reopenBlocked(s, last.id)).toBeNull();
  const open = engine.reopenMatch(s, last.id);
  expect(nextMatch(open)?.id).toBe(last.id);
  expect(find(open, final.id).team1).toBe("TBD");
  expect(open.teamStats[last.team1].wins).toBe(s.teamStats[last.team1].wins - 1);
  // The same result again lands in exactly the same place.
  const again = engine.completeMatch(open, last.id).state;
  expect(again.teamStats).toEqual(s.teamStats);
  expect(find(again, final.id).team1).toBe(final.team1);
  // Once the final has started, it is too late.
  expect(engine.reopenBlocked(engine.startMatch(s, final.id), last.id)).toMatch(/already started/);
});

describe("Settle the Score", () => {
  const sides = [["A", "B"], ["C", "D"]];
  it("stops when one side can't be caught, and picks up again if fixed", () => {
    let s = playOut(build({ kind: "score", sides, bestOf: 3 }));
    expect(engine.getTournamentWinner(s)).toBe("A + B");
    expect(orderedMatches(s)).toHaveLength(2);
    s = engine.reopenMatch(s, orderedMatches(s)[1].id);
    expect(engine.getTournamentWinner(s)).toBeNull();
    expect(orderedMatches(s)).toHaveLength(3);
  });
  it("adds a decider when ties leave it level", () => {
    let s = build({ kind: "score", sides, bestOf: 3 });
    const results = [[9, 3], [3, 9], [5, 5]];
    for (const [a, b] of results) {
      const m = nextMatch(s) as Match;
      const straight = m.team1 === "A + B";
      s = play(s, m, straight ? a : b, straight ? b : a);
    }
    expect(engine.getTournamentWinner(s)).toBeNull();
    expect(matchName(s, nextMatch(s) as Match)).toBe("Decider");
    s = playOut(s);
    expect(engine.getTournamentWinner(s)).toBe("A + B");
  });
});
