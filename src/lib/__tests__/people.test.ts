import { deriveCupRecords, type PlayedGame } from "../cup/records";
import { derivePeople } from "../people";
import { joinNames, membersOf } from "../teams";
import type { BeltSession } from "../hold-the-belt/types";

const game = (id: string, at: number, winner: string, over: Partial<PlayedGame> = {}): PlayedGame => ({
  id, at, winner, kind: "cup", name: id,
  teams: [
    { name: "Asad + Usman", members: ["Asad", "Usman"] },
    { name: "Ali + Omar", members: ["Ali", "Omar"] },
  ],
  matches: [
    { team1: "Asad + Usman", team2: "Ali + Omar", winner, played: true, runs1: 20, runs2: 12, marginRuns: 8 },
    { team1: "Asad + Usman", team2: "Ali + Omar", winner: null, played: false, runs1: null, runs2: null, marginRuns: null },
  ],
  ...over,
});
const belt: BeltSession = {
  id: "b", name: "x", players: ["asad ", "Ali", "Omar"], targetStreak: 2, gameCap: 9,
  results: [{ winner: "asad ", loser: "Ali" }, { winner: "asad ", loser: "Omar" }],
  createdAt: "2026-12-20T10:00:00Z",
};

it("splits old team names but trusts saved players", () => {
  expect(membersOf("Asad + Usman")).toEqual(["Asad", "Usman"]);
  expect(membersOf("Lions", { Lions: ["A", "B", "C"] })).toEqual(["A", "B", "C"]);
  expect(joinNames(["A", "B", "C"])).toBe("A, B & C");
});

it("credits a team win to every player in it, across games", () => {
  const people = derivePeople([game("g1", 1, "Asad + Usman")], [], [belt]);
  const by = Object.fromEntries(people.map((p) => [p.key, p]));
  expect(people).toHaveLength(4);
  expect(by.asad).toMatchObject({ titles: 2, played: 2, matchesWon: 1, matchesPlayed: 1 });
  expect(by.usman).toMatchObject({ titles: 1, played: 1 });
  expect(by.usman.wins[0]).toMatchObject({ with: "Asad", href: "/cup/g1" });
  expect(by.omar.titles).toBe(0);
});

it("keeps records with whoever set them first", () => {
  const r = deriveCupRecords([
    game("new", 2, "Asad + Usman"), game("old", 1, "Asad + Usman"),
  ]);
  expect(r.reigning).toMatchObject({ players: ["Asad", "Usman"], gameId: "new", titlesInARow: 2 });
  expect(r.highestTotal).toEqual({ who: "Asad & Usman", value: 20, gameId: "old" });
  expect(r.careers[0]).toMatchObject({ player: "Asad", titles: 2, played: 2, won: 2 });
  expect(deriveCupRecords([])).toMatchObject({ reigning: null, mostTitles: null, careers: [] });
});
