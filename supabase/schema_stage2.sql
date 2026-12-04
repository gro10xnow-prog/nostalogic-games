-- Nostalogic Games — Stage 2 Migration: Real-Time Multiplayer Rooms, Match Results & Won Credits
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/efknihcqfzcbgpksapyq/sql

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(code) = 6),
  game_id text not null check (game_id in ('superleague', 'goli-fighter', 'cricket-auction', 'live-auction', 'doura-baagh')),
  host_id uuid references public.players(id) on delete set null,
  status text not null default 'lobby' check (status in ('lobby', 'active', 'finished')),
  max_players integer not null default 10,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_rooms_code on public.rooms(code);
create index if not exists idx_rooms_game_status on public.rooms(game_id, status);

alter table public.rooms enable row level security;

create policy "Anyone can view active rooms"
  on public.rooms
  for select
  to anon, authenticated
  using (true);

create policy "Authenticated players can create rooms"
  on public.rooms
  for insert
  to authenticated
  with check (auth.uid() = host_id);

create policy "Host can update room"
  on public.rooms
  for update
  to authenticated
  using (auth.uid() = host_id);

create table if not exists public.room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid references public.players(id) on delete set null,
  guest_id text,
  display_name text not null,
  slot integer not null default 1,
  ready boolean not null default false,
  joined_at timestamptz not null default now(),
  unique(room_id, slot)
);

alter table public.room_players enable row level security;

create policy "Anyone can view room players"
  on public.room_players
  for select
  to anon, authenticated
  using (true);

create policy "Players can join rooms"
  on public.room_players
  for insert
  to anon, authenticated
  with check (true);

-- Match Results & Idempotent Won Credits Award
create table if not exists public.match_results (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  game_id text not null,
  room_code text,
  match_key text not null unique,
  credits_awarded integer not null check (credits_awarded >= 0 and credits_awarded <= 500),
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.match_results enable row level security;

create policy "Players can read own match results"
  on public.match_results
  for select
  to authenticated
  using (auth.uid() = player_id);

create or replace function public.claim_match_reward(
  p_game_id text,
  p_match_key text,
  p_credits integer,
  p_room_code text default null,
  p_summary jsonb default '{}'::jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_award integer := greatest(0, least(coalesce(p_credits, 0), 100));
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.match_results (player_id, game_id, room_code, match_key, credits_awarded, summary)
  values (v_uid, p_game_id, p_room_code, p_match_key, v_award, coalesce(p_summary, '{}'::jsonb))
  on conflict (match_key) do nothing;

  if not found then
    return 0;
  end if;

  if v_award > 0 then
    insert into public.wallet_ledger (player_id, bucket, delta, reason, reference_id)
    values (v_uid, 'won', v_award, p_game_id || '_reward', p_match_key);
  end if;

  return v_award;
end;
$$;
