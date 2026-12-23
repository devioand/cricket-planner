import type { GameId } from "@/lib/games";
import { playerKey } from "@/lib/hold-the-crease/records";
import { listBeltGames } from "./belt-repository";
import { listRoster } from "./club-repository";
import { listCreaseGames } from "./crease-repository";
import { listTournaments } from "./tournament-repository";

/**
 * Everyone who has played before, for one-tap setup. The game being set up goes
 * first, most recent first, then people saved to a club. Reusing a spelling
 * keeps careers together.
 */
export async function listRegulars(userId: string, first: GameId, limit = 10) {
  const [crease, belt, matchGames, roster] = await Promise.all([
    listCreaseGames(userId),
    listBeltGames(userId),
    listTournaments(userId),
    listRoster(userId),
  ]);
  const sources = {
    crease: crease.map((g) => g.players),
    belt: belt.map((g) => g.players),
    match: matchGames.map((g) => g.teams.flatMap((t) => t.members)),
  };
  const start = first === "crease" || first === "belt" ? first : "match";
  const names = new Map<string, string>();
  for (const players of [
    ...sources[start],
    ...Object.entries(sources).flatMap(([k, v]) => (k === start ? [] : v)),
    roster.map((p) => p.name),
  ])
    for (const p of players) if (!names.has(playerKey(p))) names.set(playerKey(p), p);
  return [...names.values()].slice(0, limit);
}
