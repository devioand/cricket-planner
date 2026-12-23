import { BeltStore } from "@/lib/hold-the-belt/belt-store";
import type { BeltSession } from "@/lib/hold-the-belt/types";
import type { CreaseSession } from "@/lib/hold-the-crease/types";
import type { TournamentSummary } from "@/lib/repositories/tournament-repository";
import { liveGames, splitTournaments } from "../home";

const NOW = Date.parse("2026-12-23T12:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

const t = (id: string, over: Partial<TournamentSummary>): TournamentSummary => ({
  id, name: id, algorithm: "round-robin", status: "in_progress", playoffFormat: "none",
  winner: null, trophy: null, teams: [{ name: "Ali + Sara", members: ["Ali", "Sara"] }, { name: "Omar", members: ["Omar"] }],
  seriesBestOf: 3, maxOvers: 1, maxWickets: 2,
  scheduledStart: null, createdAt: ago(1), updatedAt: ago(1), ...over,
});
const crease = (id: string, days: number, done: boolean): CreaseSession => {
  const start = Date.parse(ago(days));
  const inn = (player: string, s: number, e: number) => ({
    player, round: 1, startedAt: start + s, endedAt: start + e, pauses: [], shots: [],
    howOut: null, carriedBat: false,
  });
  return {
    id, name: "x", players: ["Ali", "Sara"], order: ["Ali", "Sara"], rounds: 1,
    capSeconds: null, runBonusSeconds: 0, leaderBatsLast: true, createdAt: ago(days),
    innings: done ? [inn("Ali", 0, 9000), inn("Sara", 10000, 40000)] : [inn("Ali", 0, 9000)],
  };
};
const belt = (id: string, days: number, winners: string[]): BeltSession => ({
  id, name: "x", players: ["Ali", "Sara", "Omar"], targetStreak: 2, gameCap: 9,
  results: winners.map((winner) => ({ winner, loser: "" })), createdAt: ago(days),
});

it("separates scheduled tournaments from those under way", () => {
  const { upcoming, ongoing } = splitTournaments(
    [t("later", { scheduledStart: ago(-5) }), t("soon", { scheduledStart: ago(-1) }),
     t("past", { scheduledStart: ago(1) }), t("done", { status: "completed" })],
    NOW,
  );
  expect(upcoming.map((x) => x.id)).toEqual(["soon", "later"]);
  expect(ongoing.map((x) => x.id)).toEqual(["past"]);
});

it("offers unfinished games only, and forgets abandoned quick ones", () => {
  const live = liveGames(
    [t("Cup", { updatedAt: ago(9) })],
    [crease("open", 1, false), crease("done", 1, true), crease("old", 5, false)],
    [belt("b1", 0.5, ["Ali"]), belt("won", 0.5, ["Ali", "Ali"]), belt("unstarted", 0, [])],
    NOW,
  );
  expect(live.map((g) => g.key)).toEqual(["b1", "open", "Cup"]);
  expect(live[0].detail).toBe("Ali has the belt");
  expect(live[2]).toMatchObject({ detail: "Ali & Sara, Omar", href: "/cup/Cup", kind: "cup" });
});

it("lists belt sessions saved on the device", () => {
  window.localStorage.clear();
  const s = BeltStore.create({ name: "x", players: ["A", "B", "C"], targetStreak: 3, gameCap: 9 });
  expect(BeltStore.listLocal().map((b) => b.id)).toEqual([s.id]);
});
