-- SAINT-LOUP INVESTIGATION — schéma initial Supabase
-- À exécuter dans Supabase > SQL Editor.
-- Pour une mise en production, renforcer les politiques RLS et ajouter une authentification admin.

create extension if not exists pgcrypto;

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null default 'L''Affaire des oubliés',
  status text not null default 'waiting' check (status in ('waiting','live','finished')),
  created_at timestamptz not null default now()
);

create table if not exists public.teams (
  id text not null,
  game_code text not null references public.games(code) on delete cascade,
  name text not null,
  color text not null default '#df4545',
  player_count integer not null default 0,
  current_step integer not null default 1,
  score integer not null default 0,
  primary key (game_code, id)
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  game_code text not null references public.games(code) on delete cascade,
  pseudo text not null,
  team_id text not null,
  lat double precision,
  lng double precision,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (game_code, team_id) references public.teams(game_code, id) on delete cascade
);

create table if not exists public.clue_progress (
  id uuid primary key default gen_random_uuid(),
  game_code text not null references public.games(code) on delete cascade,
  team_id text not null,
  clue_number integer not null,
  completed_at timestamptz not null default now(),
  unique(game_code, team_id, clue_number)
);

create table if not exists public.team_notes (
  id uuid primary key default gen_random_uuid(),
  game_code text not null references public.games(code) on delete cascade,
  team_id text not null,
  player_pseudo text not null,
  note text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  game_code text not null references public.games(code) on delete cascade,
  team_id text not null,
  answer text not null,
  submitted_at timestamptz not null default now()
);

create or replace function public.refresh_team_player_count()
returns trigger language plpgsql as $$
begin
  update public.teams
  set player_count = (select count(*) from public.players p where p.game_code = coalesce(new.game_code, old.game_code) and p.team_id = coalesce(new.team_id, old.team_id))
  where game_code = coalesce(new.game_code, old.game_code) and id = coalesce(new.team_id, old.team_id);
  return coalesce(new, old);
end;
$$;

drop trigger if exists players_count_after_change on public.players;
create trigger players_count_after_change
after insert or delete on public.players
for each row execute function public.refresh_team_player_count();

alter table public.games enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.clue_progress enable row level security;
alter table public.team_notes enable row level security;
alter table public.submissions enable row level security;

-- Politiques de démarrage pour un prototype de partie privée par code.
-- À durcir avant toute utilisation publique : ne pas exposer les opérations admin anonymement.
create policy "games readable" on public.games for select using (true);
create policy "teams readable" on public.teams for select using (true);
create policy "players readable" on public.players for select using (true);
create policy "players join" on public.players for insert with check (true);
create policy "players update own row prototype" on public.players for update using (true) with check (true);
create policy "teams update prototype" on public.teams for update using (true) with check (true);
create policy "notes prototype" on public.team_notes for all using (true) with check (true);
create policy "progress prototype" on public.clue_progress for all using (true) with check (true);
create policy "submissions prototype" on public.submissions for all using (true) with check (true);

-- Données de démonstration. Remplacez le code si vous créez une autre partie.
insert into public.games(code, title) values ('LOUP2026', 'L''Affaire des oubliés') on conflict (code) do nothing;
insert into public.teams(id, game_code, name, color) values
('veilleurs','LOUP2026','Les Veilleurs','#e34b4b'),
('corbeaux','LOUP2026','Les Corbeaux','#9b8cff'),
('silencieux','LOUP2026','Les Silencieux','#e5ad58'),
('fantomes','LOUP2026','Les Fantômes','#66b6a4')
on conflict (game_code,id) do nothing;

-- Activez Realtime pour les tables players et teams depuis Database > Replication.
