-- ============================================================================
-- KlipChat — Supabase Postgres Schema
-- Tables: profiles, credit_transactions, poll_votes, referrals,
--         referral_commissions, projects
-- Includes: RLS policies, signup trigger with auto-referral attribution,
--           and atomic RPC functions for credits, poll rewards, and webhooks.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. PROFILES ----------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text,
  payout_email text,
  credits integer not null default 1 check (credits >= 0),
  has_purchased boolean not null default false,
  referral_code text not null unique,
  referred_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_referral_code on public.profiles (referral_code);
create index if not exists idx_profiles_referred_by on public.profiles (referred_by);

-- 2. CREDIT TRANSACTIONS (Ledger + Webhook Idempotency) ----------------------
create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta integer not null,
  reason text not null check (
    reason in ('signup_bonus', 'poll_reward', 'pack_purchase', 'video_export', 'admin_adjustment')
  ),
  provider text check (provider in ('creem', 'polar', 'stripe', 'lemonsqueezy', 'paystack', 'internal')),
  external_order_id text,
  amount_cents integer default 0 check (amount_cents >= 0),
  currency text default 'USD',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_credit_tx_provider_order
  on public.credit_transactions (provider, external_order_id)
  where external_order_id is not null;

create index if not exists idx_credit_tx_user on public.credit_transactions (user_id, created_at desc);

-- 3. FEATURE-REQUEST POLL VOTES (1 Free Credit per User) ---------------------
create table if not exists public.poll_votes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  feature_key text not null check (
    feature_key in (
      'auto_subtitles',
      'ai_story_writer',
      'batch_export',
      'custom_sound_pack',
      'voice_cloning'
    )
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_poll_votes_feature on public.poll_votes (feature_key);

-- 4. AFFILIATE REFERRALS & 20% COMMISSIONS -----------------------------------
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  referred_user_id uuid not null unique references public.profiles (id) on delete cascade,
  referral_code text not null,
  status text not null default 'signed_up' check (status in ('signed_up', 'converted')),
  created_at timestamptz not null default now()
);

create index if not exists idx_referrals_referrer on public.referrals (referrer_id, created_at desc);

create table if not exists public.referral_commissions (
  id uuid primary key default gen_random_uuid(),
  referral_id uuid not null references public.referrals (id) on delete cascade,
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  transaction_id uuid not null unique references public.credit_transactions (id) on delete cascade,
  gross_amount_cents integer not null check (gross_amount_cents > 0),
  commission_rate numeric(4, 2) not null default 0.20,
  commission_amount_cents integer not null check (commission_amount_cents >= 0),
  currency text not null default 'USD',
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'void')),
  created_at timestamptz not null default now()
);

create index if not exists idx_ref_commissions_referrer
  on public.referral_commissions (referrer_id, created_at desc);

-- 5. SAVED STUDIO PROJECTS ---------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default 'Untitled Story',
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_user on public.projects (user_id, updated_at desc);

-- ============================================================================
-- HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

create or replace function public.generate_referral_code()
returns text
language plpgsql
set search_path = public, extensions
as $$
declare
  candidate text;
begin
  loop
    candidate := upper(
      substr(
        replace(md5(random()::text || clock_timestamp()::text || pg_backend_pid()::text), '0', 'K'),
        1,
        8
      )
    );
    exit when not exists (select 1 from public.profiles where referral_code = candidate);
  end loop;
  return candidate;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_ref_code text;
  v_referrer_id uuid;
  v_display_name text;
begin
  v_ref_code := nullif(upper(trim(coalesce(new.raw_user_meta_data ->> 'referred_by_code', ''))), '');

  if v_ref_code is not null then
    begin
      select id into v_referrer_id
      from public.profiles
      where referral_code = v_ref_code
        and has_purchased = true
      limit 1;
    exception when others then
      v_referrer_id := null;
    end;
  end if;

  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Creator'
  );

  insert into public.profiles (id, email, display_name, credits, referral_code, referred_by)
  values (
    new.id,
    coalesce(new.email, ''),
    v_display_name,
    1,
    public.generate_referral_code(),
    case when v_referrer_id is not null and v_referrer_id <> new.id then v_referrer_id else null end
  )
  on conflict (id) do nothing;

  if found then
    insert into public.credit_transactions (user_id, delta, reason, provider, metadata)
    values (new.id, 1, 'signup_bonus', 'internal', jsonb_build_object('note', 'Welcome free export'));

    if v_referrer_id is not null and v_referrer_id <> new.id then
      begin
        insert into public.referrals (referrer_id, referred_user_id, referral_code, status)
        values (v_referrer_id, new.id, v_ref_code, 'signed_up')
        on conflict (referred_user_id) do nothing;
      exception when others then
        null;
      end;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- ATOMIC RPC FUNCTIONS
-- ============================================================================

-- One-time feature poll vote -> grants +1 free export credit atomically
create or replace function public.vote_feature_and_claim_credit(p_feature_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_new_credits integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if exists (select 1 from public.poll_votes where user_id = v_uid) then
    select credits into v_new_credits from public.profiles where id = v_uid;
    return jsonb_build_object('already_voted', true, 'credits', v_new_credits);
  end if;

  insert into public.poll_votes (user_id, feature_key)
  values (v_uid, p_feature_key);

  update public.profiles
  set credits = credits + 1, updated_at = now()
  where id = v_uid
  returning credits into v_new_credits;

  insert into public.credit_transactions (user_id, delta, reason, provider, metadata)
  values (v_uid, 1, 'poll_reward', 'internal', jsonb_build_object('feature_key', p_feature_key));

  return jsonb_build_object('already_voted', false, 'credits', v_new_credits);
end;
$$;

-- Atomic credit consumption on finished export
create or replace function public.consume_export_credit(p_project_title text default 'Untitled Story')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_credits integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select credits into v_credits
  from public.profiles
  where id = v_uid
  for update;

  if v_credits is null or v_credits < 1 then
    return jsonb_build_object('ok', false, 'error', 'insufficient_credits', 'credits', coalesce(v_credits, 0));
  end if;

  update public.profiles
  set credits = credits - 1, updated_at = now()
  where id = v_uid
  returning credits into v_credits;

  insert into public.credit_transactions (user_id, delta, reason, provider, metadata)
  values (v_uid, -1, 'video_export', 'internal', jsonb_build_object('project_title', p_project_title));

  return jsonb_build_object('ok', true, 'credits', v_credits);
end;
$$;

-- Service-role RPC called by Stripe / LemonSqueezy / Paystack webhook
create or replace function public.grant_purchased_credits(
  p_user_id uuid,
  p_credits integer,
  p_provider text,
  p_external_order_id text,
  p_amount_cents integer,
  p_currency text default 'USD',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx_id uuid;
  v_new_credits integer;
  v_ref record;
  v_commission_cents integer;
begin
  if p_credits <= 0 then
    raise exception 'Credits must be positive';
  end if;

  -- Idempotency guard for retried payment webhooks
  if exists (
    select 1 from public.credit_transactions
    where provider = p_provider and external_order_id = p_external_order_id
  ) then
    return jsonb_build_object('status', 'duplicate_ignored');
  end if;

  insert into public.credit_transactions (
    user_id, delta, reason, provider, external_order_id, amount_cents, currency, metadata
  )
  values (
    p_user_id, p_credits, 'pack_purchase', p_provider, p_external_order_id, p_amount_cents, p_currency, p_metadata
  )
  returning id into v_tx_id;

  update public.profiles
  set credits = credits + p_credits,
      has_purchased = true,
      updated_at = now()
  where id = p_user_id
  returning credits into v_new_credits;

  -- 20% affiliate commission attribution
  select * into v_ref
  from public.referrals
  where referred_user_id = p_user_id
  limit 1;

  if v_ref.id is not null and p_amount_cents > 0 then
    v_commission_cents := round(p_amount_cents * 0.20)::integer;

    update public.referrals
    set status = 'converted'
    where id = v_ref.id;

    insert into public.referral_commissions (
      referral_id, referrer_id, transaction_id, gross_amount_cents,
      commission_rate, commission_amount_cents, currency, status
    )
    values (
      v_ref.id, v_ref.referrer_id, v_tx_id, p_amount_cents,
      0.20, v_commission_cents, p_currency, 'approved'
    )
    on conflict (transaction_id) do nothing;
  end if;

  return jsonb_build_object('status', 'granted', 'transaction_id', v_tx_id, 'credits', v_new_credits);
end;
$$;

-- Post-OAuth referral attribution (e.g. Google sign-in after arriving via ?ref=CODE)
create or replace function public.claim_referral_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := nullif(upper(trim(coalesce(p_code, ''))), '');
  v_referrer_id uuid;
  v_existing uuid;
begin
  if v_uid is null or v_clean is null then
    return jsonb_build_object('ok', false);
  end if;

  select referred_by into v_existing from public.profiles where id = v_uid;
  if v_existing is not null then
    return jsonb_build_object('ok', false, 'reason', 'already_attributed');
  end if;

  select id into v_referrer_id
  from public.profiles
  where referral_code = v_clean
    and has_purchased = true
  limit 1;

  if v_referrer_id is null or v_referrer_id = v_uid then
    return jsonb_build_object('ok', false, 'reason', 'invalid_code');
  end if;

  update public.profiles
  set referred_by = v_referrer_id, updated_at = now()
  where id = v_uid and referred_by is null;

  insert into public.referrals (referrer_id, referred_user_id, referral_code, status)
  values (v_referrer_id, v_uid, v_clean, 'signed_up')
  on conflict (referred_user_id) do nothing;

  return jsonb_build_object('ok', true);
end;
$$;

-- Public read-only poll tally view (no PII exposed)
create or replace view public.poll_vote_totals as
select feature_key, count(*)::integer as votes
from public.poll_votes
group by feature_key;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.poll_votes enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_commissions enable row level security;
alter table public.projects enable row level security;

drop policy if exists "Users view own profile" on public.profiles;
create policy "Users view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users update own display_name" on public.profiles;
create policy "Users update own display_name"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Lock down profile writes so browser clients can NEVER tamper with credits,
-- has_purchased, referral_code, or referred_by directly via PostgREST.
revoke update on public.profiles from authenticated;
grant update (display_name, payout_email) on public.profiles to authenticated;

drop policy if exists "Users view own credit transactions" on public.credit_transactions;
create policy "Users view own credit transactions"
  on public.credit_transactions for select
  using (auth.uid() = user_id);

drop policy if exists "Users view own poll vote" on public.poll_votes;
create policy "Users view own poll vote"
  on public.poll_votes for select
  using (auth.uid() = user_id);

drop policy if exists "Referrers view own referrals" on public.referrals;
create policy "Referrers view own referrals"
  on public.referrals for select
  using (auth.uid() = referrer_id);

drop policy if exists "Referrers view own commissions" on public.referral_commissions;
create policy "Referrers view own commissions"
  on public.referral_commissions for select
  using (auth.uid() = referrer_id);

drop policy if exists "Users CRUD own projects" on public.projects;
create policy "Users CRUD own projects"
  on public.projects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select on public.poll_vote_totals to anon, authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.generate_referral_code() from public, anon, authenticated;

revoke execute on function public.vote_feature_and_claim_credit(text) from public, anon;
grant execute on function public.vote_feature_and_claim_credit(text) to authenticated;

revoke execute on function public.consume_export_credit(text) from public, anon;
grant execute on function public.consume_export_credit(text) to authenticated;

revoke execute on function public.claim_referral_code(text) from public, anon;
grant execute on function public.claim_referral_code(text) to authenticated;

revoke execute on function public.grant_purchased_credits(uuid, integer, text, text, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.grant_purchased_credits(uuid, integer, text, text, integer, text, jsonb) to service_role;
