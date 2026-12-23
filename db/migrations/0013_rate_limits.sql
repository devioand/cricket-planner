-- Counts how often something was asked for, so login codes can't be used to
-- flood someone's inbox. The app runs as several short-lived servers, so the
-- count has to live here. Keys are hashed: no email or IP address is stored.

create table if not exists public.rate_limits (
  key        text primary key,
  count      integer not null default 1,
  started_at timestamptz not null default now()
);

create index if not exists rate_limits_started_idx on public.rate_limits (started_at);

alter table public.rate_limits enable row level security;
