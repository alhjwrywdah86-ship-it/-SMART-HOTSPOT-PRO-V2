-- ============================================================================
-- SMART HOTSPOT PRO — Multi-Tenant Supabase PostgreSQL Schema & RPC Functions
-- Target Project: https://cxnkbjxqrsvrvpprpwsi.supabase.co
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. NETWORKS TABLE (Multi-Tenant Isolation per owner_id & unique slug)
create table if not exists public.networks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  slug text unique not null check (slug ~ '^[a-zA-Z0-9_-]{2,40}$'),
  name text not null,
  tagline text default '',
  welcome_message text default '',
  religious_card text default '',
  continue_title text default '',
  continue_message text default '',
  support_phone text default '',
  support_hours text default '',
  support_message text default '',
  logo_url text default '',
  promo_banner_text text default '',
  promo_banner_url text default '',
  unified_wallet_code text default '',
  theme jsonb not null default '{"bgColor":"#0A1120","surfaceColor":"#111D38","lightGoldColor":"#E5B84B","borderPreset":"blue","borderColor":"#3B82F6"}'::jsonb,
  wallets jsonb not null default '[]'::jsonb,
  packages jsonb not null default '[]'::jsonb,
  pos_locations jsonb not null default '[]'::jsonb,
  instructions jsonb not null default '[]'::jsonb,
  mikrotik_host text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. CARDS TABLE (Pure 8 or 9 digit numeric vouchers scoped to network_id)
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  network_id uuid not null references public.networks(id) on delete cascade,
  card_number text not null check (card_number ~ '^[0-9]{8,9}$'),
  password text not null default '',
  speed_label text not null,
  duration_label text not null,
  price numeric(12, 2) not null default 0,
  status text not null default 'available' check (status in ('available', 'used')),
  device_bound_id text,
  advanced_options jsonb default '{}'::jsonb,
  batch_name text default '',
  used_at timestamptz,
  created_at timestamptz not null default now(),
  unique(network_id, card_number)
);

-- 3. SALES LOGS TABLE (Audit & Sales History scoped to network_id)
create table if not exists public.sales_logs (
  id uuid primary key default gen_random_uuid(),
  network_id uuid not null references public.networks(id) on delete cascade,
  card_id uuid references public.cards(id) on delete set null,
  card_number text not null,
  event_type text not null check (event_type in ('redeem', 'generate', 'admin_action')),
  speed_label text default '',
  duration_label text default '',
  amount numeric(12, 2) not null default 0,
  device_id text default '',
  details jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Indexes for fast multi-tenant lookups
create index if not exists idx_networks_slug on public.networks(slug);
create index if not exists idx_cards_network_status on public.cards(network_id, status);
create index if not exists idx_cards_lookup on public.cards(network_id, card_number);
create index if not exists idx_sales_logs_network on public.sales_logs(network_id, created_at desc);

-- Enable Row Level Security (Strict Multi-Tenant Isolation)
alter table public.networks enable row level security;
alter table public.cards enable row level security;
alter table public.sales_logs enable row level security;

-- Owners can only manage their own network
create policy "Owners manage own networks"
  on public.networks for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Owners can only manage cards belonging to their networks
create policy "Owners manage own cards"
  on public.cards for all
  using (
    exists (
      select 1 from public.networks n
      where n.id = cards.network_id and n.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.networks n
      where n.id = cards.network_id and n.owner_id = auth.uid()
    )
  );

-- Owners can only view logs belonging to their networks
create policy "Owners view own sales_logs"
  on public.sales_logs for select
  using (
    exists (
      select 1 from public.networks n
      where n.id = sales_logs.network_id and n.owner_id = auth.uid()
    )
  );

-- 4. RPC: get_public_network(p_slug text)
-- Returns safe public configuration for a tenant portal without exposing cards or owner secrets
create or replace function public.get_public_network(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_network record;
begin
  select
    id, slug, name, tagline, welcome_message, religious_card,
    continue_title, continue_message,
    support_phone, support_hours, support_message,
    logo_url, promo_banner_text, promo_banner_url,
    unified_wallet_code, theme, wallets, packages, pos_locations, instructions,
    mikrotik_host, created_at, updated_at
  into v_network
  from public.networks
  where lower(slug) = lower(trim(p_slug))
  limit 1;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  return jsonb_build_object(
    'found', true,
    'network', to_jsonb(v_network)
  );
end;
$$;

-- 5. RPC: redeem_hotspot_card(...)
-- Atomically validates and redeems a voucher for a specific tenant network
create or replace function public.redeem_hotspot_card(
  p_network_slug text,
  p_card_number text,
  p_selected_speed text default null,
  p_device_id text default null,
  p_advanced_options jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_network_id uuid;
  v_card record;
  v_device_mode text;
begin
  if p_card_number is null or p_card_number !~ '^[0-9]{8,9}$' then
    return jsonb_build_object('ok', false, 'code', 'INVALID_FORMAT');
  end if;

  select id into v_network_id
  from public.networks
  where lower(slug) = lower(trim(p_network_slug))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NETWORK_NOT_FOUND');
  end if;

  select * into v_card
  from public.cards
  where network_id = v_network_id
    and card_number = p_card_number
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'CARD_NOT_FOUND');
  end if;

  v_device_mode := coalesce(p_advanced_options->>'deviceBinding', 'none');

  if v_card.status = 'used' then
    -- Allow re-login ONLY if explicitly bound to this same device and not unlocking
    if v_card.device_bound_id is not null and p_device_id is not null and v_card.device_bound_id = p_device_id then
      if v_device_mode = 'unbind' then
        update public.cards set device_bound_id = null where id = v_card.id;
      end if;
      return jsonb_build_object(
        'ok', true,
        'code', 'RECONNECTED',
        'card', jsonb_build_object(
          'id', v_card.id,
          'card_number', v_card.card_number,
          'password', v_card.password,
          'speed_label', coalesce(nullif(p_selected_speed, ''), v_card.speed_label),
          'duration_label', v_card.duration_label,
          'price', v_card.price,
          'status', v_card.status,
          'used_at', v_card.used_at
        )
      );
    end if;

    return jsonb_build_object(
      'ok', false,
      'code', 'ALREADY_USED',
      'used_at', v_card.used_at
    );
  end if;

  update public.cards
  set
    status = 'used',
    used_at = now(),
    device_bound_id = case
      when v_device_mode = 'bind' then p_device_id
      when v_device_mode = 'unbind' then null
      else device_bound_id
    end,
    advanced_options = coalesce(p_advanced_options, '{}'::jsonb)
  where id = v_card.id;

  insert into public.sales_logs (
    network_id, card_id, card_number, event_type,
    speed_label, duration_label, amount, device_id, details
  ) values (
    v_network_id, v_card.id, v_card.card_number, 'redeem',
    coalesce(nullif(p_selected_speed, ''), v_card.speed_label),
    v_card.duration_label,
    v_card.price,
    coalesce(p_device_id, ''),
    coalesce(p_advanced_options, '{}'::jsonb)
  );

  return jsonb_build_object(
    'ok', true,
    'code', 'SUCCESS',
    'card', jsonb_build_object(
      'id', v_card.id,
      'card_number', v_card.card_number,
      'password', v_card.password,
      'speed_label', coalesce(nullif(p_selected_speed, ''), v_card.speed_label),
      'duration_label', v_card.duration_label,
      'price', v_card.price,
      'status', 'used',
      'used_at', now()
    )
  );
end;
$$;

grant execute on function public.get_public_network(text) to anon, authenticated;
grant execute on function public.redeem_hotspot_card(text, text, text, text, jsonb) to anon, authenticated;
