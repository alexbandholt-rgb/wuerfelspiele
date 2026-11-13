-- Schema für Spielzettel. Kein Auth: Spiele werden über die 6-stellige ID geteilt.

create table if not exists public.games (
  id text primary key,
  type text not null,
  players text[] not null,
  created_at timestamp without time zone default now()
);

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  game_id text references public.games(id) on delete cascade,
  player text not null,
  field text not null,
  value integer,
  updated_at timestamp without time zone default now()
);

create index if not exists scores_game_id_idx on public.scores (game_id);

alter table public.games enable row level security;
alter table public.scores enable row level security;

drop policy if exists "games_all" on public.games;
create policy "games_all" on public.games for all using (true) with check (true);

drop policy if exists "scores_all" on public.scores;
create policy "scores_all" on public.scores for all using (true) with check (true);

-- Realtime für Live-Sync (die App pollt zusätzlich alle 1,5 s als Fallback)
alter publication supabase_realtime add table public.games;
alter publication supabase_realtime add table public.scores;
