// Finished Hold the Belt games, per user account. Every query is scoped to a
// userId so a user can only ever read or change their own games.

import { pool } from "@/lib/db";
import { parseSession } from "@/lib/hold-the-belt/parse";
import { finishedAt } from "@/lib/hold-the-belt/records";
import type { BeltSession } from "@/lib/hold-the-belt/types";
import { renameBelt } from "@/lib/names";
import { getNames } from "./names";

/** Newest first. Rows that no longer validate are skipped, never thrown. */
export async function listBeltGames(userId: string): Promise<BeltSession[]> {
  const [{ rows }, names] = await Promise.all([
    pool.query(
      `select session from public.belt_games
        where user_id = $1
        order by finished_at desc`,
      [userId],
    ),
    getNames(userId),
  ]);
  return rows
    .map((r) => parseSession(r.session))
    .filter((s): s is BeltSession => s !== null)
    .map((s) => renameBelt(s, names));
}

export async function getBeltGame(
  userId: string,
  id: string,
): Promise<BeltSession | null> {
  const [{ rows }, names] = await Promise.all([
    pool.query(`select session from public.belt_games where id = $1 and user_id = $2`, [id, userId]),
    getNames(userId),
  ]);
  const session = rows[0] ? parseSession(rows[0].session) : null;
  return session && renameBelt(session, names);
}

/** Idempotent. Returns false if the id already belongs to another account. */
export async function saveBeltGame(
  userId: string,
  session: BeltSession,
): Promise<boolean> {
  const res = await pool.query(
    `insert into public.belt_games (id, user_id, session, finished_at)
     values ($1, $2, $3::jsonb, $4)
     on conflict (id) do update
       set session = excluded.session, finished_at = excluded.finished_at
       where belt_games.user_id = excluded.user_id`,
    [session.id, userId, JSON.stringify(session), new Date(finishedAt(session))],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function deleteBeltGame(userId: string, id: string): Promise<void> {
  await pool.query(
    `delete from public.belt_games where id = $1 and user_id = $2`,
    [id, userId],
  );
}
