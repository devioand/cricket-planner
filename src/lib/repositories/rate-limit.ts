import { createHash } from "node:crypto";
import { pool } from "@/lib/db";

export interface Limit {
  key: string;
  max: number;
}

/**
 * Count one more use of each key and say whether all are within their hourly
 * limit. One statement, so requests at the same moment can't slip past.
 */
export async function withinHourlyLimits(limits: Limit[]): Promise<boolean> {
  const keys = limits.map(({ key }) => createHash("sha256").update(key).digest("hex"));
  const { rows } = await pool.query<{ key: string; count: number }>(
    `with old as (
       delete from public.rate_limits
       where started_at < now() - interval '1 day' and key <> all($1::text[])
     )
     insert into public.rate_limits as r (key)
     select k from unnest($1::text[]) k order by k
     on conflict (key) do update set
       count = case when r.started_at < now() - interval '1 hour' then 1 else r.count + 1 end,
       started_at = case when r.started_at < now() - interval '1 hour' then now() else r.started_at end
     returning key, count`,
    [keys],
  );
  return rows.every((row) => row.count <= limits[keys.indexOf(row.key)].max);
}
