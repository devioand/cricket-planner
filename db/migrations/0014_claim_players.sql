-- A player can claim their name in someone else's games. Games keep the names
-- as they were typed; an alias says which person a typed name means, and the
-- person carries the name to show. So a claim, a new name or an undo never
-- rewrites a game.

alter table public.people
  add column if not exists original_name text; -- the name before it was claimed

create unique index if not exists people_user_claimed_key
  on public.people (user_id, claimed_by) where claimed_by is not null;
create index if not exists people_claimed_by_idx on public.people (claimed_by);

create table if not exists public.people_aliases (
  user_id    text not null references public."user"(id) on delete cascade,
  player_key text not null, -- a typed name, trimmed and lowercased
  person_id  uuid not null references public.people(id) on delete cascade,
  primary key (user_id, player_key)
);
create index if not exists people_aliases_person_idx on public.people_aliases (person_id);

-- One link per account that lets friends claim their name in its games.
create table if not exists public.people_invites (
  user_id    text primary key references public."user"(id) on delete cascade,
  token      text not null unique,
  created_at timestamptz not null default now()
);

-- Profile photos: small square JPEGs, made on the phone. A new photo gets a new
-- id, so phones can keep each one forever.
create table if not exists public.photos (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null unique references public."user"(id) on delete cascade,
  data       bytea not null,
  created_at timestamptz not null default now()
);

alter table public.people_aliases enable row level security;
alter table public.people_invites enable row level security;
alter table public.photos         enable row level security;
