// Claiming: a real account takes over its name in someone's games. The account
// that kept score is the owner; it hands out the invite link and can undo a
// wrong claim. See db/migrations/0014_claim_players.sql for how names work.

import { randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { playerKey } from "@/lib/hold-the-crease/records";

const newToken = () => randomBytes(12).toString("base64url");

async function transaction<T>(run: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("begin");
    const result = await run(db);
    await db.query("commit");
    return result;
  } catch (e) {
    await db.query("rollback").catch(() => {});
    throw e;
  } finally {
    db.release();
  }
}

/** Changes to one owner's people happen one at a time. */
const lockOwner = (db: PoolClient, ownerId: string) =>
  db.query(`select pg_advisory_xact_lock(hashtextextended('people:' || $1, 0))`, [ownerId]);

/** The owner's link, made the first time it's needed. */
export async function getInviteToken(ownerId: string): Promise<string> {
  const { rows } = await pool.query(
    `insert into public.people_invites (user_id, token) values ($1, $2)
     on conflict (user_id) do update set token = people_invites.token
     returning token`,
    [ownerId, newToken()],
  );
  return String(rows[0].token);
}

export async function findInvite(token: string): Promise<{ ownerId: string; ownerName: string } | null> {
  const { rows } = await pool.query(
    `select u.id, u.name from public.people_invites i
       join public."user" u on u.id = i.user_id
      where i.token = $1`,
    [token],
  );
  return rows[0] ? { ownerId: String(rows[0].id), ownerName: String(rows[0].name) } : null;
}

export interface Membership {
  /** people.id */
  personId: string;
  ownerId: string;
  ownerName: string;
  /** How they are shown in this owner's games. */
  name: string;
}

/** Every owner's games in which this account has claimed its name. */
export async function listMemberships(userId: string): Promise<Membership[]> {
  const { rows } = await pool.query(
    `select pe.id, pe.user_id, pe.name, u.name as owner_name
       from public.people pe
       join public."user" u on u.id = pe.user_id
      where pe.claimed_by = $1
      order by (pe.user_id = $1) desc, lower(u.name)`,
    [userId],
  );
  return rows.map((r) => ({
    personId: String(r.id),
    ownerId: String(r.user_id),
    ownerName: String(r.owner_name),
    name: String(r.name),
  }));
}

/**
 * Show `wanted` for this person from now on, old games included. If someone else
 * in the same games already goes by it, they keep the name they had.
 * `others` are the names of everyone else in the owner's games.
 */
async function showAs(db: PoolClient, ownerId: string, personId: string, wanted: string, others: string[]) {
  const key = playerKey(wanted);
  if (others.some((o) => playerKey(o) === key)) return;
  const { rowCount } = await db.query(
    `select 1 from public.people where user_id = $1 and lower(name) = $2 and id <> $3
     union all
     select 1 from public.people_aliases where user_id = $1 and player_key = $2 and person_id <> $3`,
    [ownerId, key, personId],
  );
  if (rowCount) return;
  await db.query(`update public.people set name = $1 where id = $2`, [wanted, personId]);
  await db.query(
    `insert into public.people_aliases (user_id, player_key, person_id) values ($1, $2, $3)
     on conflict do nothing`,
    [ownerId, key, personId],
  );
}

export type ClaimOutcome = "ok" | "taken" | "already";

export async function claimPlayer(input: {
  ownerId: string;
  claimantId: string;
  /** The name being claimed, as the owner's games show it. */
  player: string;
  wanted: string;
  others: string[];
}): Promise<ClaimOutcome> {
  const { ownerId, claimantId, player, wanted, others } = input;
  return transaction(async (db) => {
    await lockOwner(db, ownerId);
    const mine = await db.query(
      `select lower(name) as key from public.people where user_id = $1 and claimed_by = $2`,
      [ownerId, claimantId],
    );
    if (mine.rows[0]) return mine.rows[0].key === playerKey(player) ? "ok" : "already";

    const { rows } = await db.query(
      `insert into public.people (user_id, name) values ($1, $2)
       on conflict (user_id, lower(name)) do update set name = people.name
       returning id, claimed_by`,
      [ownerId, player.trim()],
    );
    const personId = String(rows[0].id);
    if (rows[0].claimed_by) return "taken";
    await db.query(
      `update public.people set claimed_by = $1, original_name = name where id = $2`,
      [claimantId, personId],
    );
    await db.query(
      `insert into public.people_aliases (user_id, player_key, person_id) values ($1, $2, $3)
       on conflict do nothing`,
      [ownerId, playerKey(player), personId],
    );
    await showAs(db, ownerId, personId, wanted, others);
    return "ok";
  });
}

/** Follow a changed name in one owner's games. */
export async function renameMember(m: Membership, wanted: string, others: string[]): Promise<void> {
  await transaction(async (db) => {
    await lockOwner(db, m.ownerId);
    await showAs(db, m.ownerId, m.personId, wanted, others);
  });
}

/**
 * Undo a claim: every game shows the names as they were typed again. When the
 * owner takes a name back, the old link stops working too, so whoever took it
 * by mistake can't simply take it again.
 */
export async function releasePlayer(
  by: string,
  who: { personId: string } | { name: string },
): Promise<boolean> {
  return transaction(async (db) => {
    const { rows } =
      "personId" in who
        ? await db.query(
            `select id, user_id, claimed_by from public.people
              where id::text = $2 and claimed_by = $1`,
            [by, who.personId],
          )
        : await db.query(
            `select id, user_id, claimed_by from public.people
              where user_id = $1 and lower(name) = $2 and claimed_by is not null`,
            [by, playerKey(who.name)],
          );
    if (!rows[0]) return false;
    const { id, user_id: ownerId, claimed_by: claimedBy } = rows[0];
    await lockOwner(db, ownerId);
    await db.query(`delete from public.people_aliases where person_id = $1`, [id]);
    await db.query(
      `update public.people
          set claimed_by = null, name = coalesce(original_name, name), original_name = null
        where id = $1`,
      [id],
    );
    if (by === ownerId && claimedBy !== ownerId)
      await db.query(`update public.people_invites set token = $2 where user_id = $1`, [ownerId, newToken()]);
    return true;
  });
}

/** Saves a photo in place of the last one and returns its address. */
export async function savePhoto(userId: string, jpeg: Buffer): Promise<string> {
  const { rows } = await pool.query(
    `insert into public.photos (user_id, data) values ($1, $2)
     on conflict (user_id) do update
       set id = gen_random_uuid(), data = excluded.data, created_at = now()
     returning id`,
    [userId, jpeg],
  );
  return `/api/photo/${rows[0].id}`;
}

export async function getPhoto(id: string): Promise<Buffer | null> {
  const { rows } = await pool.query(`select data from public.photos where id = $1`, [id]);
  return rows[0]?.data ?? null;
}
