import { cache } from "react";
import { pool } from "@/lib/db";
import type { Names } from "@/lib/names";

/** A name in someone's games that belongs to a real account. */
export interface Face {
  /** The typed name, as a `playerKey`. */
  key: string;
  name: string;
  photo: string | null;
  claimedBy: string | null;
}

/** Every typed name in this account's games that means a known person. */
export const listFaces = cache(async (userId: string): Promise<Face[]> => {
  const { rows } = await pool.query(
    `select a.player_key, pe.name, pe.claimed_by, u.image
       from public.people_aliases a
       join public.people pe on pe.id = a.person_id
       left join public."user" u on u.id = pe.claimed_by
      where a.user_id = $1`,
    [userId],
  );
  return rows.map((r) => ({
    key: String(r.player_key),
    name: String(r.name),
    photo: (r.image as string) ?? null,
    claimedBy: (r.claimed_by as string) ?? null,
  }));
});

export const getNames = cache(
  async (userId: string): Promise<Names> =>
    new Map((await listFaces(userId)).map((f) => [f.key, f.name])),
);
