// Clubs + saved players, persisted per user account in Neon. Every function is
// scoped to a userId so a user can only ever touch their own clubs/players.

import { pool } from "@/lib/db";
import { playerKey } from "@/lib/hold-the-crease/records";
import { shownName } from "@/lib/names";
import { getNames } from "./names";

export interface ClubPlayer {
  /** Membership id (a club_players row) — used to remove them from THIS club. */
  id: string;
  /** The shared person identity (a people row) — used to rename them
   *  everywhere, since one person can belong to several clubs. */
  personId: string;
  name: string;
  lastPlayedAt: string | null;
  createdAt: string;
}

/** One human in the account's roster, with the clubs they belong to. */
export interface RosterPerson {
  /** people.id */
  id: string;
  name: string;
  /** Names of the clubs this person is currently in (may be empty). */
  clubs: string[];
  lastPlayedAt: string | null;
}

export interface ClubSummary {
  id: string;
  name: string;
  playerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClubWithPlayers extends ClubSummary {
  players: ClubPlayer[];
}

const iso = (v: unknown): string | null =>
  v == null ? null : new Date(v as string).toISOString();

/** All of a user's clubs, most-recently-updated first. */
export async function listClubs(userId: string): Promise<ClubSummary[]> {
  const { rows } = await pool.query(
    `select c.id, c.name, c.created_at, c.updated_at,
            (select count(*) from public.club_players p where p.club_id = c.id) as player_count
       from public.clubs c
      where c.user_id = $1
      order by c.updated_at desc`,
    [userId],
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    playerCount: Number(r.player_count),
    createdAt: iso(r.created_at) as string,
    updatedAt: iso(r.updated_at) as string,
  }));
}

/** Everyone in a club the user owns, recent players first. */
export async function listClubPlayers(userId: string, clubId: string): Promise<ClubPlayer[]> {
  const { rows } = await pool.query(
    `select cp.id, cp.person_id, pe.name, cp.last_played_at, cp.created_at
       from public.club_players cp
       join public.clubs c on c.id = cp.club_id
       join public.people pe on pe.id = cp.person_id
      where cp.club_id = $1 and c.user_id = $2
      order by cp.last_played_at desc nulls last, lower(pe.name) asc`,
    [clubId, userId],
  );
  return rows.map((p) => ({
    id: String(p.id),
    personId: String(p.person_id),
    name: String(p.name),
    lastPlayedAt: iso(p.last_played_at),
    createdAt: iso(p.created_at) as string,
  }));
}

/**
 * The account's whole roster — one row per person (already de-duplicated, since
 * a person is a single identity), with the clubs they belong to and when they
 * last played. Most-recently-played first. Powers the club-agnostic setup picker
 * and the "you already have them" suggestions when adding to a club.
 */
export async function listRoster(userId: string): Promise<RosterPerson[]> {
  const { rows } = await pool.query(
    `select pe.id, pe.name,
            coalesce(
              array_agg(c.name order by c.name) filter (where c.id is not null),
              '{}'
            ) as clubs,
            max(cp.last_played_at) as last_played_at
       from public.people pe
       left join public.club_players cp on cp.person_id = pe.id
       left join public.clubs c on c.id = cp.club_id
      where pe.user_id = $1
      group by pe.id, pe.name
      order by max(cp.last_played_at) desc nulls last, lower(pe.name) asc`,
    [userId],
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    clubs: (r.clubs as string[]) ?? [],
    lastPlayedAt: iso(r.last_played_at),
  }));
}

export async function createClub(userId: string, name: string): Promise<string> {
  const { rows } = await pool.query(
    `insert into public.clubs (user_id, name) values ($1, $2) returning id`,
    [userId, name.trim() || "My Club"],
  );
  return String(rows[0].id);
}

export async function renameClub(userId: string, id: string, name: string): Promise<void> {
  await pool.query(
    `update public.clubs set name = $1, updated_at = now() where id = $2 and user_id = $3`,
    [name.trim(), id, userId],
  );
}

export async function deleteClub(userId: string, id: string): Promise<void> {
  await pool.query(`delete from public.clubs where id = $1 and user_id = $2`, [id, userId]);
}

/** Bump updated_at so this club sorts first / becomes the default active one. */
export async function touchClub(userId: string, id: string): Promise<void> {
  await pool.query(
    `update public.clubs set updated_at = now() where id = $1 and user_id = $2`,
    [id, userId],
  );
}

type AddResult = { ok: true; id: string } | { ok: false; error: "duplicate" | "not_found" };

/**
 * Add a person to a club the user owns, by name. The person is a shared identity
 * across the account: if someone with this name already exists they are REUSED
 * (linked to this club) rather than duplicated; otherwise a new person is
 * created. Fails with "duplicate" only when that person is already in THIS club.
 */
export async function addPlayer(
  userId: string,
  clubId: string,
  name: string,
): Promise<AddResult> {
  // An older spelling of someone who claimed their profile still means them.
  const shown = shownName(await getNames(userId), name.trim());
  // Naming the row on conflict changes nothing, but makes it come back.
  const { rows } = await pool.query(
    `with club as (
       select id from public.clubs where id = $1 and user_id = $2
     ),
     person as (
       insert into public.people (user_id, name) select $2, $3 from club
         on conflict (user_id, lower(name)) do update set name = people.name
       returning id
     ),
     member as (
       insert into public.club_players (club_id, person_id)
       select club.id, person.id from club, person
         on conflict (club_id, person_id) do nothing
       returning id
     )
     select club.id as club, (select id from member) as member from club`,
    [clubId, userId, shown],
  );
  if (rows.length === 0) return { ok: false, error: "not_found" };
  if (!rows[0].member) return { ok: false, error: "duplicate" };
  return { ok: true, id: String(rows[0].member) };
}

/**
 * Rename a person the user owns. Because a person is one shared identity, this
 * renames them in EVERY club they belong to. `personId` is a people.id. Someone
 * who claimed their profile chooses their own name.
 */
export async function renamePlayer(
  userId: string,
  personId: string,
  name: string,
): Promise<{ ok: boolean; error?: "duplicate" | "claimed" }> {
  if ((await getNames(userId)).has(playerKey(name))) return { ok: false, error: "duplicate" };
  try {
    const res = await pool.query(
      `update public.people set name = $1
        where id = $2 and user_id = $3 and claimed_by is null`,
      [name.trim(), personId, userId],
    );
    return (res.rowCount ?? 0) > 0 ? { ok: true } : { ok: false, error: "claimed" };
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { ok: false, error: "duplicate" };
    throw e;
  }
}

/**
 * Remove a person from a club — deletes the membership only. The person stays in
 * your roster and in any other clubs they belong to. `membershipId` is a
 * club_players.id.
 */
export async function removePlayer(userId: string, membershipId: string): Promise<void> {
  await pool.query(
    `delete from public.club_players cp
       using public.clubs c
      where cp.id = $1 and cp.club_id = c.id and c.user_id = $2`,
    [membershipId, userId],
  );
}
