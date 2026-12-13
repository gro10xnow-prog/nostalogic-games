-- Nostalogic Games — Stage 4 Migration: Goli Fighter Tournament Roster
-- Run this in your Supabase SQL Editor after schema.sql, schema_stage2.sql, and schema_stage3_goli.sql:
-- https://supabase.com/dashboard/project/efknihcqfzcbgpksapyq/sql

create table if not exists public.tournament_fighters (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null unique references public.players(id) on delete cascade,
  tickify_ref text,
  discord_handle text,
  slug text not null unique check (char_length(trim(slug)) between 2 and 64),
  fighter_name text not null check (char_length(trim(fighter_name)) between 1 and 48),
  bangla_name text,
  body_type text not null default 'balanced',
  weight_class text not null default 'middleweight',
  weapon text not null default 'fists',
  skin_color text not null default '#d49a6a',
  top_color text not null default '#e63946',
  bottom_color text not null default '#1d3557',
  accent_color text not null default '#f4a261',
  proj_color text not null default '#ffb703',
  special_name text not null default 'Dhaka Strike',
  ulti_name text not null default 'Bengal Fury',
  intro_quote text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  locked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_tournament_fighters_slug
  on public.tournament_fighters(slug);

create index if not exists idx_tournament_fighters_status_created_at
  on public.tournament_fighters(status, created_at desc);

alter table public.tournament_fighters enable row level security;

drop policy if exists "Anyone can view tournament fighters" on public.tournament_fighters;
drop policy if exists "Anyone can view approved or own tournament fighters" on public.tournament_fighters;
create policy "Anyone can view approved or own tournament fighters"
  on public.tournament_fighters
  for select
  to anon, authenticated
  using (
    status = 'approved'
    or auth.uid() = player_id
    or exists (
      select 1 from public.players p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists "Authenticated players can insert own tournament fighter" on public.tournament_fighters;
drop policy if exists "Authenticated players or admins can insert tournament fighter" on public.tournament_fighters;
create policy "Authenticated players or admins can insert tournament fighter"
  on public.tournament_fighters
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.players p
      where p.id = auth.uid() and p.role = 'admin'
    )
    or (
      auth.uid() = player_id
      and status = 'pending'
      and now() < timestamptz '2027-01-01T00:00:00+06:00'
    )
  );

drop policy if exists "Authenticated players can update own tournament fighter" on public.tournament_fighters;
drop policy if exists "Authenticated players or admins can update tournament fighter" on public.tournament_fighters;
create policy "Authenticated players or admins can update tournament fighter"
  on public.tournament_fighters
  for update
  to authenticated
  using (
    exists (
      select 1 from public.players p
      where p.id = auth.uid() and p.role = 'admin'
    )
    or (
      auth.uid() = player_id
      and now() < timestamptz '2027-01-01T00:00:00+06:00'
      and (locked_at is null or locked_at > now())
    )
  )
  with check (
    exists (
      select 1 from public.players p
      where p.id = auth.uid() and p.role = 'admin'
    )
    or (
      auth.uid() = player_id
      and status = 'pending'
      and now() < timestamptz '2027-01-01T00:00:00+06:00'
    )
  );
