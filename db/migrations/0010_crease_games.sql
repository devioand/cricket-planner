-- Finished Hold the Crease games, saved per account so history and all-time
-- records follow the user across devices. Games are played local-first; a row is
-- written once the game is over.
--
-- `session` is the whole innings log (validated by lib/hold-the-crease/parse.ts);
-- standings, awards and records are always derived from it, never stored.
-- `id` is generated on the device, which makes re-sending a game idempotent.

create table if not exists public.crease_games (
  id          text primary key,
  user_id     text not null references public."user"(id) on delete cascade,
  session     jsonb not null,
  finished_at timestamptz not null,
  created_at  timestamptz not null default now()
);

create index if not exists crease_games_user_finished_idx
  on public.crease_games (user_id, finished_at desc);

alter table public.crease_games enable row level security;
