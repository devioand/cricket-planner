// Everyone in one account's games: who has played, what they've won, and who
// has claimed their name. Server only.

import { createHash } from "node:crypto";
import { playerKey } from "@/lib/hold-the-crease/records";
import { derivePeople, type Person } from "@/lib/people";
import { listBeltGames } from "@/lib/repositories/belt-repository";
import { listRoster } from "@/lib/repositories/club-repository";
import { listCreaseGames } from "@/lib/repositories/crease-repository";
import { listFaces } from "@/lib/repositories/names";
import { listPlayedGames, listTournaments } from "@/lib/repositories/tournament-repository";

export interface GroupPlayer {
  /** Stands for the player in links, so no name ends up in a web address. */
  ref: string;
  name: string;
  played: number;
  titles: number;
  photo: string | null;
  claimedBy: string | null;
}

export const playerRef = (ownerId: string, name: string) =>
  createHash("sha256").update(`${ownerId}:${playerKey(name)}`).digest("base64url").slice(0, 12);

/** Everyone with a finished game, best first. */
export async function loadPeople(ownerId: string): Promise<Person[]> {
  return derivePeople(
    ...(await Promise.all([listPlayedGames(ownerId), listCreaseGames(ownerId), listBeltGames(ownerId)])),
  );
}

/** Everyone the owner has written down anywhere, best first. */
export async function loadGroup(ownerId: string): Promise<GroupPlayer[]> {
  const [people, tournaments, roster, faces] = await Promise.all([
    loadPeople(ownerId),
    listTournaments(ownerId),
    listRoster(ownerId),
    listFaces(ownerId),
  ]);
  const face = new Map(faces.map((f) => [f.key, f]));
  const players = new Map<string, GroupPlayer>();
  const add = (name: string, played = 0, titles = 0) => {
    const key = playerKey(name);
    if (!key || players.has(key)) return;
    players.set(key, {
      ref: playerRef(ownerId, name),
      name: name.trim(),
      played,
      titles,
      photo: face.get(key)?.photo ?? null,
      claimedBy: face.get(key)?.claimedBy ?? null,
    });
  };
  for (const p of people) add(p.name, p.played, p.titles);
  for (const t of tournaments) for (const side of t.teams) for (const name of side.members) add(name);
  for (const p of roster) add(p.name);
  return [...players.values()];
}
