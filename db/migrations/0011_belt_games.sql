-- Finished Hold the Belt games, saved per account so history, records and the
-- current belt holder follow the user across devices. Same shape and rules as
-- crease_games (0010): played local-first, written once decided.
--
-- `session` is the whole result log (validated by lib/hold-the-belt/parse.ts);
-- standings, champions and records are always derived from it, never stored.
-- `id` is generated on the device, which makes re-sending a game idempotent.

create table if not exists public.belt_games (
  id          text primary key,
  user_id     text not null references public."user"(id) on delete cascade,
  session     jsonb not null,
  finished_at timestamptz not null,
  created_at  timestamptz not null default now()
);

create index if not exists belt_games_user_finished_idx
  on public.belt_games (user_id, finished_at desc);

alter table public.belt_games enable row level security;
