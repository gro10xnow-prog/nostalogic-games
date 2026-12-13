-- Nostalogic Games — Stage 3 Migration: Goli Fighter Leaderboard, Room Cleanup RLS & Spend Credits RPC
-- Run this in your Supabase SQL Editor after schema.sql and schema_stage2.sql:
-- https://supabase.com/dashboard/project/efknihcqfzcbgpksapyq/sql

-- 1. Global Arcade Leaderboard for Goli Fighter
create table if not exists public.goli_leaderboard (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null unique references public.players(id) on delete cascade,
  display_name text not null default 'Player' check (char_length(trim(display_name)) > 0),
  top_arcade_score integer not null default 0 check (top_arcade_score >= 0),
  best_street_rank text not null default 'ROOKIE' check (char_length(trim(best_street_rank)) > 0),
  arcade_clears integer not null default 0 check (arcade_clears >= 0),
  matches_won integer not null default 0 check (matches_won >= 0),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_goli_leaderboard_score
  on public.goli_leaderboard(top_arcade_score desc, updated_at asc);

alter table public.goli_leaderboard enable row level security;

drop policy if exists "Anyone can view Goli Fighter leaderboard" on public.goli_leaderboard;
create policy "Anyone can view Goli Fighter leaderboard"
  on public.goli_leaderboard
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Players can insert own leaderboard entry" on public.goli_leaderboard;
create policy "Players can insert own leaderboard entry"
  on public.goli_leaderboard
  for insert
  to authenticated
  with check (auth.uid() = player_id);

drop policy if exists "Players can update own leaderboard entry" on public.goli_leaderboard;
create policy "Players can update own leaderboard entry"
  on public.goli_leaderboard
  for update
  to authenticated
  using (auth.uid() = player_id)
  with check (auth.uid() = player_id);

-- 2. Room Players Update & Delete RLS Policies (Host / Self Cleanup)
drop policy if exists "Players or host can update room players" on public.room_players;
create policy "Players or host can update room players"
  on public.room_players
  for update
  to authenticated
  using (
    auth.uid() = player_id
    or exists (
      select 1
      from public.rooms r
      where r.id = room_players.room_id
        and r.host_id = auth.uid()
    )
  )
  with check (
    auth.uid() = player_id
    or exists (
      select 1
      from public.rooms r
      where r.id = room_players.room_id
        and r.host_id = auth.uid()
    )
  );

drop policy if exists "Players or host can remove room players" on public.room_players;
create policy "Players or host can remove room players"
  on public.room_players
  for delete
  to authenticated
  using (
    auth.uid() = player_id
    or exists (
      select 1
      from public.rooms r
      where r.id = room_players.room_id
        and r.host_id = auth.uid()
    )
  );

-- 3. Idempotent Spend Credits RPC (Deducts in Won -> Bonus -> Purchased order)
create index if not exists idx_wallet_ledger_player_ref
  on public.wallet_ledger(player_id, reference_id)
  where reference_id is not null;

create or replace function public.spend_credits(
  p_game_id text,
  p_spend_key text,
  p_cost integer,
  p_reason text default 'cosmetic_unlock'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_won integer := 0;
  v_bonus integer := 0;
  v_purchased integer := 0;
  v_total integer := 0;
  v_remaining integer := 0;
  v_deduct_won integer := 0;
  v_deduct_bonus integer := 0;
  v_deduct_purchased integer := 0;
  v_reason text := coalesce(nullif(trim(p_reason), ''), coalesce(nullif(trim(p_game_id), ''), 'game') || '_spend');
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_spend_key is null or char_length(trim(p_spend_key)) = 0 then
    raise exception 'p_spend_key is required';
  end if;

  if p_cost is null or p_cost <= 0 then
    raise exception 'p_cost must be greater than 0';
  end if;

  -- Serialize concurrent spends for this player to prevent double-spend races
  perform 1 from public.players where id = v_uid for update;
  if not found then
    raise exception 'Player profile not found';
  end if;

  -- Idempotency check: if this spend_key already deducted credits, return current balance
  if exists (
    select 1
    from public.wallet_ledger
    where player_id = v_uid
      and reference_id = p_spend_key
      and delta < 0
  ) then
    select coalesce(sum(delta), 0)::integer
      into v_total
      from public.wallet_ledger
      where player_id = v_uid;

    return jsonb_build_object(
      'ok', true,
      'spent', 0,
      'remaining_credits', v_total,
      'already_processed', true
    );
  end if;

  -- Compute current per-bucket balances
  select
    coalesce(sum(case when bucket = 'won' then delta else 0 end), 0)::integer,
    coalesce(sum(case when bucket = 'bonus' then delta else 0 end), 0)::integer,
    coalesce(sum(case when bucket = 'purchased' then delta else 0 end), 0)::integer,
    coalesce(sum(delta), 0)::integer
  into v_won, v_bonus, v_purchased, v_total
  from public.wallet_ledger
  where player_id = v_uid;

  if v_total < p_cost then
    raise exception 'Insufficient credits (balance: %, required: %)', v_total, p_cost;
  end if;

  -- Deduct in strict Won -> Bonus -> Purchased order
  v_remaining := p_cost;

  if v_won > 0 and v_remaining > 0 then
    v_deduct_won := least(v_won, v_remaining);
    v_remaining := v_remaining - v_deduct_won;
    insert into public.wallet_ledger (player_id, bucket, delta, reason, reference_id)
    values (v_uid, 'won', -v_deduct_won, v_reason, p_spend_key);
  end if;

  if v_bonus > 0 and v_remaining > 0 then
    v_deduct_bonus := least(v_bonus, v_remaining);
    v_remaining := v_remaining - v_deduct_bonus;
    insert into public.wallet_ledger (player_id, bucket, delta, reason, reference_id)
    values (v_uid, 'bonus', -v_deduct_bonus, v_reason, p_spend_key);
  end if;

  if v_purchased > 0 and v_remaining > 0 then
    v_deduct_purchased := least(v_purchased, v_remaining);
    v_remaining := v_remaining - v_deduct_purchased;
    insert into public.wallet_ledger (player_id, bucket, delta, reason, reference_id)
    values (v_uid, 'purchased', -v_deduct_purchased, v_reason, p_spend_key);
  end if;

  return jsonb_build_object(
    'ok', true,
    'spent', p_cost,
    'remaining_credits', v_total - p_cost,
    'already_processed', false
  );
end;
$$;
