import type { TournamentState } from "@/contexts/tournament-context/types";
import { deriveView as beltView } from "../hold-the-belt/engine";
import { parseSession as parseBelt } from "../hold-the-belt/parse";
import type { BeltSession } from "../hold-the-belt/types";
import { parseSession as parseCrease } from "../hold-the-crease/parse";
import type { CreaseSession } from "../hold-the-crease/types";
import { cleanName, renameBelt, renameCrease, renameSides, renameState, shownTeam } from "../names";

const names = new Map([["usman", "Usman K"], ["ali", "Ali"]]);

it("cleans typed names and refuses empty ones", () => {
  expect(cleanName("  Usman   Khan ")).toBe("Usman Khan");
  expect(cleanName("A + B")).toBe("A B"); // "+" would split a team
  expect(cleanName("x".repeat(99))).toHaveLength(24);
  expect([cleanName("  "), cleanName(null), cleanName("+")]).toEqual([null, null, null]);
});

it("renames players and teams named after them, not teams with their own name", () => {
  const { sides, team } = renameSides(
    [
      { name: "Asad + usman", members: ["Asad", "usman"] },
      { name: "Lions", members: ["ali", "Omar"] },
    ],
    names,
  );
  expect(sides).toEqual([
    { name: "Asad + Usman K", members: ["Asad", "Usman K"] },
    { name: "Lions", members: ["Ali", "Omar"] },
  ]);
  expect(team("Asad + usman")).toBe("Asad + Usman K");
  expect(shownTeam(names, "asad + usman")).toBe("asad + Usman K");
});

it("leaves a game alone when two players would become one", () => {
  const { sides } = renameSides(
    [{ name: "usman", members: ["usman"] }, { name: "Usman K", members: ["Usman K"] }],
    names,
  );
  expect(sides.map((s) => s.name)).toEqual(["usman", "Usman K"]);
});

it("follows a name through a whole cup", () => {
  const innings = (teamName: string) => ({ teamName, runs: 1, wickets: 0, overs: 1, ballsFaced: 6, isAllOut: false, runRate: 1 });
  const state = {
    teams: ["Usman", "Omar"],
    members: { Usman: ["Usman"], Omar: ["Omar"] },
    teamStats: {
      Usman: { teamName: "Usman", wins: 1 },
      Omar: { teamName: "Omar", wins: 0, biggestWin: { opponent: "Usman", margin: 2, marginType: "runs" } },
    },
    matches: [{
      id: "m1", team1: "Usman", team2: "Omar", label: "Usman",
      toss: { tossWinner: "Omar", tossLoser: "Usman", decision: "bat" },
      result: { winner: "Usman", loser: "Omar", team1Innings: innings("Usman"), team2Innings: null, matchType: "completed" },
    }],
  } as unknown as TournamentState;
  const next = renameState(state, names);
  expect(next.teams).toEqual(["Usman K", "Omar"]);
  expect(next.members).toEqual({ "Usman K": ["Usman K"], Omar: ["Omar"] });
  expect(next.teamStats["Usman K"]).toMatchObject({ teamName: "Usman K", wins: 1 });
  expect(next.teamStats.Omar.biggestWin?.opponent).toBe("Usman K");
  expect(next.matches[0]).toMatchObject({
    team1: "Usman K", team2: "Omar", label: "Usman",
    toss: { tossWinner: "Omar", tossLoser: "Usman K" },
    result: { winner: "Usman K", loser: "Omar", team1Innings: { teamName: "Usman K" }, team2Innings: null },
  });
  expect(state.teams[0]).toBe("Usman"); // the original is untouched
});

it("keeps quick games valid and their results the same", () => {
  const belt: BeltSession = {
    id: "b", name: "x", players: ["usman ", "ali", "Omar"], targetStreak: 2, gameCap: 9,
    results: [{ winner: "usman ", loser: "ali" }, { winner: "usman ", loser: "Omar" }],
    createdAt: "2026-12-20T10:00:00Z",
  };
  const renamed = renameBelt(belt, names);
  expect(parseBelt(renamed)).not.toBeNull();
  expect([beltView(belt).champion, beltView(renamed).champion]).toEqual(["usman ", "Usman K"]);

  const crease: CreaseSession = {
    id: "c", name: "x", players: ["Usman", "Ali"], order: ["Ali", "Usman"], rounds: 1, capSeconds: null,
    runBonusSeconds: 0, leaderBatsLast: false, createdAt: "2026-12-20T10:00:00Z",
    innings: [{ player: "Usman", round: 1, startedAt: 1, endedAt: 5, pauses: [], shots: [], howOut: null, carriedBat: false }],
  };
  const c = renameCrease(crease, names);
  expect(parseCrease(c)).toEqual(c);
  expect([c.order, c.innings[0].player]).toEqual([["Ali", "Usman K"], "Usman K"]);
});
