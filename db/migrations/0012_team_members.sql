-- Who played in each team, saved as names of their own. Until now a pair was
-- only stored as one string ("Asad + Usman"), so a win could not be credited to
-- each player. Null on older rows: the app splits their name on " + " instead
-- (see lib/teams.ts), which is exactly how those names were built.

alter table public.teams add column if not exists members text[];
