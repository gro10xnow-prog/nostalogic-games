-- Nostalogic Games — Stage 1 Schema (Auth-ready, One Wallet Ledger, Manual Top-Up, Waitlists)
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/efknihcqfzcbgpksapyq/sql

-- 1. Waitlist Entries (Cricket Auction League, Live Auction Events, etc.)
create table if not exists public.waitlist_entries (
  id uuid primary key default gen_random_uuid(),
  game_id text not null,
  name text not null check (char_length(trim(name)) > 0),
  contact text not null check (char_length(trim(contact)) > 0),
  created_at timestamptz not null default now()
);

alter table public.waitlist_entries enable row level security;

create policy "Anyone can submit a waitlist entry"
  on public.waitlist_entries
  for insert
  to anon, authenticated
  with check (true);

-- 2. Player Profiles (OTP-ready: phone_number & phone_verified included for future SMS provider)
create table if not exists public.players (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player',
  email text,
  phone_number text,
  phone_verified boolean not null default false,
  role text not null default 'player' check (role in ('player', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.players enable row level security;

create policy "Players can read own profile"
  on public.players
  for select
  to authenticated
  using (auth.uid() = id);

create policy "Players can update own display_name"
  on public.players
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 3. One Wallet Immutable Credit Ledger (1 credit = 2 BDT)
-- Guardrails: No cash-out, no P2P transfers, no pay-to-win.
create table if not exists public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  bucket text not null check (bucket in ('purchased', 'won', 'bonus')),
  delta integer not null check (delta <> 0),
  reason text not null,
  reference_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_wallet_ledger_player on public.wallet_ledger(player_id, created_at desc);

alter table public.wallet_ledger enable row level security;

create policy "Players can read own wallet ledger"
  on public.wallet_ledger
  for select
  to authenticated
  using (auth.uid() = player_id);

-- Aggregate view for current balances per bucket
create or replace view public.player_wallet_balances
with (security_invoker = true) as
select
  player_id,
  coalesce(sum(case when bucket = 'purchased' then delta else 0 end), 0)::integer as purchased_credits,
  coalesce(sum(case when bucket = 'won' then delta else 0 end), 0)::integer as won_credits,
  coalesce(sum(case when bucket = 'bonus' then delta else 0 end), 0)::integer as bonus_credits,
  coalesce(sum(delta), 0)::integer as total_credits
from public.wallet_ledger
group by player_id;

-- Auto-create player profile + starter grant (50 Bonus credits = 100 BDT value) on signup
create or replace function public.handle_new_player()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.players (id, display_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'Player'), '@', 1)),
    new.email
  )
  on conflict (id) do nothing;

  insert into public.wallet_ledger (player_id, bucket, delta, reason, reference_id)
  values (new.id, 'bonus', 50, 'starter_grant', 'signup_' || new.id::text);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_player();

-- 4. Manual Top-Up Requests (WhatsApp / bKash / Nagad TrxID & Screenshot Verification)
create table if not exists public.topup_requests (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  reference_code text not null unique,
  pack_credits integer not null check (pack_credits > 0),
  amount_bdt integer not null check (amount_bdt = pack_credits * 2),
  payment_method text not null check (payment_method in ('bkash', 'nagad', 'whatsapp')),
  trx_id text,
  proof_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.players(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.topup_requests enable row level security;

create policy "Players can create own topup requests"
  on public.topup_requests
  for insert
  to authenticated
  with check (auth.uid() = player_id and status = 'pending');

create policy "Players can read own topup requests"
  on public.topup_requests
  for select
  to authenticated
  using (auth.uid() = player_id);

-- Atomic admin approval RPC: marks request approved and mints Purchased credits
create or replace function public.approve_topup_request(req_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.topup_requests%rowtype;
  v_is_admin boolean;
begin
  select (role = 'admin') into v_is_admin from public.players where id = auth.uid();
  if not coalesce(v_is_admin, false) then
    raise exception 'Admin privileges required';
  end if;

  select * into v_req from public.topup_requests where id = req_id for update;
  if not found then
    raise exception 'Top-up request not found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Top-up request is already %', v_req.status;
  end if;

  update public.topup_requests
  set status = 'approved',
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = req_id;

  insert into public.wallet_ledger (player_id, bucket, delta, reason, reference_id)
  values (v_req.player_id, 'purchased', v_req.pack_credits, 'manual_topup_approved', v_req.reference_code);
end;
$$;
