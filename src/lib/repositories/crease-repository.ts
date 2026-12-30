// Finished Hold the Crease games, per user account. Every query is scoped to a
// userId so a user can only ever read or change their own games.

import { pool } from "@/lib/db";
import { parseSession } from "@/lib/hold-the-crease/parse";
import { finishedAt } from "@/lib/hold-the-crease/records";
import type { CreaseSession } from "@/lib/hold-the-crease/types";
import { renameCrease } from "@/lib/names";
import { getNames } from "./names";

/** Newest first. Rows that no longer validate are skipped, never thrown. */
export async function listCreaseGames(userId: string): Promise<CreaseSession[]> {
  const [{ rows }, names] = await Promise.all([
    pool.query(
      `select session from public.crease_games
        where user_id = $1
        order by finished_at desc`,
      [userId],
    ),
    getNames(userId),
  ]);
  return rows
    .map((r) => parseSession(r.session))
    .filter((s): s is CreaseSession => s !== null)
    .map((s) => renameCrease(s, names));
}

export async function getCreaseGame(
  userId: string,
  id: string,
): Promise<CreaseSession | null> {
  const [{ rows }, names] = await Promise.all([
    pool.query(`select session from public.crease_games where id = $1 and user_id = $2`, [id, userId]),
    getNames(userId),
  ]);
  const session = rows[0] ? parseSession(rows[0].session) : null;
  return session && renameCrease(session, names);
}

/** Idempotent. Returns false if the id already belongs to another account. */
export async function saveCreaseGame(
  userId: string,
  session: CreaseSession,
): Promise<boolean> {
  const res = await pool.query(
    `insert into public.crease_games (id, user_id, session, finished_at)
     values ($1, $2, $3::jsonb, $4)
     on conflict (id) do update
       set session = excluded.session, finished_at = excluded.finished_at
       where crease_games.user_id = excluded.user_id`,
    [session.id, userId, JSON.stringify(session), new Date(finishedAt(session))],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function deleteCreaseGame(userId: string, id: string): Promise<void> {
  await pool.query(
    `delete from public.crease_games where id = $1 and user_id = $2`,
    [id, userId],
  );
}
