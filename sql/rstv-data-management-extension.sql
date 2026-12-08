-- RSTV 2.0 — DATA MANAGEMENT EXTENSION
-- Run once in Supabase → SQL Editor → New query.
-- This extends the existing RSTV tables; it does not delete existing content.

create extension if not exists pgcrypto;

-- Keep the existing UUID-based schema compatible with the admin modules.
alter table public.rstv_matches
    add column if not exists updated_at timestamptz not null default now();

alter table public.rstv_news
    add column if not exists updated_at timestamptz not null default now();

alter table public.rstv_tournaments
    alter column title drop not null;

alter table public.rstv_tournaments
    add column if not exists team_limit integer not null default 8,
    add column if not exists end_date date,
    add column if not exists winner_id uuid references public.teams(id) on delete set null;

-- Tournament participants.
create table if not exists public.rstv_tournament_teams (
    id uuid primary key default gen_random_uuid(),
    tournament_id uuid not null references public.rstv_tournaments(id) on delete cascade,
    team_id uuid not null references public.teams(id) on delete cascade,
    seed integer not null default 999,
    created_at timestamptz not null default now(),
    constraint rstv_tournament_teams_tournament_id_team_id_key
        unique (tournament_id, team_id)
);

-- Tournament bracket.
create table if not exists public.rstv_tournament_matches (
    id uuid primary key default gen_random_uuid(),
    tournament_id uuid not null references public.rstv_tournaments(id) on delete cascade,
    round_number integer not null,
    match_number integer not null,
    team1_id uuid references public.teams(id) on delete set null,
    team2_id uuid references public.teams(id) on delete set null,
    team1_score integer,
    team2_score integer,
    winner_id uuid references public.teams(id) on delete set null,
    status text not null default 'upcoming',
    next_match_id uuid references public.rstv_tournament_matches(id) on delete set null,
    created_at timestamptz not null default now(),
    unique (tournament_id, round_number, match_number)
);

-- Optional roster management used by the Teams section.
create table if not exists public.team_players (
    id uuid primary key default gen_random_uuid(),
    team_id uuid not null references public.teams(id) on delete cascade,
    nickname text not null,
    game_id text,
    is_substitute boolean not null default false,
    is_captain boolean not null default false,
    display_order integer not null default 1,
    created_at timestamptz not null default now()
);

-- Enable RLS and create admin/public access policies.
alter table public.rstv_tournament_teams enable row level security;
alter table public.rstv_tournament_matches enable row level security;
alter table public.team_players enable row level security;

drop policy if exists "RSTV public read tournament teams" on public.rstv_tournament_teams;
drop policy if exists "RSTV admins manage tournament teams" on public.rstv_tournament_teams;
drop policy if exists "RSTV public read tournament matches" on public.rstv_tournament_matches;
drop policy if exists "RSTV admins manage tournament matches" on public.rstv_tournament_matches;
drop policy if exists "RSTV public read team players" on public.team_players;
drop policy if exists "RSTV admins manage team players" on public.team_players;

create policy "RSTV public read tournament teams"
on public.rstv_tournament_teams for select to anon, authenticated using (true);
create policy "RSTV admins manage tournament teams"
on public.rstv_tournament_teams for all to authenticated
using (public.is_rstv_admin()) with check (public.is_rstv_admin());

create policy "RSTV public read tournament matches"
on public.rstv_tournament_matches for select to anon, authenticated using (true);
create policy "RSTV admins manage tournament matches"
on public.rstv_tournament_matches for all to authenticated
using (public.is_rstv_admin()) with check (public.is_rstv_admin());

create policy "RSTV public read team players"
on public.team_players for select to anon, authenticated using (true);
create policy "RSTV admins manage team players"
on public.team_players for all to authenticated
using (public.is_rstv_admin()) with check (public.is_rstv_admin());

grant select on public.rstv_tournament_teams, public.rstv_tournament_matches, public.team_players to anon, authenticated;
grant insert, update, delete on public.rstv_tournament_teams, public.rstv_tournament_matches, public.team_players to authenticated;

-- Public image buckets used by the admin panel.
insert into storage.buckets (id, name, public)
values
    ('team-logos', 'team-logos', true),
    ('news-images', 'news-images', true),
    ('tournament-banners', 'tournament-banners', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "RSTV public read media" on storage.objects;
drop policy if exists "RSTV admins upload media" on storage.objects;
drop policy if exists "RSTV admins update media" on storage.objects;
drop policy if exists "RSTV admins delete media" on storage.objects;

create policy "RSTV public read media"
on storage.objects for select to anon, authenticated
using (bucket_id in ('team-logos', 'news-images', 'tournament-banners'));

create policy "RSTV admins upload media"
on storage.objects for insert to authenticated
with check (
    bucket_id in ('team-logos', 'news-images', 'tournament-banners')
    and public.is_rstv_admin()
);

create policy "RSTV admins update media"
on storage.objects for update to authenticated
using (
    bucket_id in ('team-logos', 'news-images', 'tournament-banners')
    and public.is_rstv_admin()
)
with check (
    bucket_id in ('team-logos', 'news-images', 'tournament-banners')
    and public.is_rstv_admin()
);

create policy "RSTV admins delete media"
on storage.objects for delete to authenticated
using (
    bucket_id in ('team-logos', 'news-images', 'tournament-banners')
    and public.is_rstv_admin()
);

-- Refresh API schema cache.
notify pgrst, 'reload schema';
