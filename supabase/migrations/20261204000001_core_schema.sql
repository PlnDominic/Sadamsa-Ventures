-- Ghana Automotive Spare Parts Marketplace: core schema (v1)
-- Conventions: uuid PKs, GHS stored as numeric(12,2), timestamps in UTC (timestamptz),
-- soft-delete via deleted_at/archived status where legal retention applies.

create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- ───────────── Enums ─────────────
create type user_role as enum ('buyer','dealer','catalogue_editor','moderator','admin');
create type verification_status as enum ('not_submitted','pending','verified','rejected','needs_info');
create type dealer_status as enum ('pending_review','active','suspended');
create type billing_state as enum ('trial','active','payment_pending','past_due','grace','expired','suspended','cancelled');
create type part_condition as enum ('new_genuine_oem','new_aftermarket','used','refurbished','core_for_repair','unknown');
create type price_type as enum ('fixed','negotiable','quote_required');
create type stock_status as enum ('in_stock','limited','out_of_stock','preorder');
create type listing_status as enum ('draft','active','paused','sold','archived','removed');
create type fitment_confidence as enum ('catalogue_verified','seller_confirmed','unverified');
create type inquiry_status as enum ('new','sent_to_dealer','dealer_responded','buyer_contacted','fulfilled','closed');
create type request_status as enum ('open','offers_received','contacted','fulfilled','closed');
create type report_status as enum ('open','reviewing','actioned','dismissed');
create type payment_status as enum ('pending','succeeded','failed','refunded');

-- ───────────── Reference: geography ─────────────
create table regions (
  id serial primary key,
  name text not null unique
);

-- ───────────── Users ─────────────
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique,                       -- E.164, e.g. +233241234567
  email text,
  display_name text,
  role user_role not null default 'buyer',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create or replace function is_staff(min_roles user_role[] default array['admin']::user_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = any(min_roles) and deleted_at is null);
$$;
create or replace function is_admin() returns boolean language sql stable as $$ select is_staff(array['admin']::user_role[]) $$;

-- ───────────── Dealers ─────────────
create table dealers (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references profiles(id),
  business_name text not null,
  slug text not null unique,
  dealer_type text,                        -- e.g. 'new parts shop', 'used parts', 'workshop'
  description text,
  public_phone text not null,
  whatsapp_phone text,
  operating_hours jsonb,
  logo_key text,
  verification_status verification_status not null default 'not_submitted',
  verification_evidence_keys text[] not null default '{}',  -- private storage keys
  status dealer_status not null default 'pending_review',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on dealers(owner_user_id);

create table dealer_locations (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references dealers(id) on delete cascade,
  region_id int references regions(id),
  city text not null,
  locality text not null,                  -- market/area, e.g. 'Abossey Okai'
  address text,
  ghanapost_gps text,                      -- e.g. GA-123-4567 (optional)
  latitude numeric(9,6),
  longitude numeric(9,6),
  is_primary boolean not null default false
);
create unique index dealer_one_primary on dealer_locations(dealer_id) where is_primary;

create table dealer_staff (
  dealer_id uuid not null references dealers(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  permissions text[] not null default '{listings,inquiries}',
  primary key (dealer_id, user_id)
);

create or replace function dealer_access(d uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from dealers where id = d and owner_user_id = auth.uid())
      or exists (select 1 from dealer_staff where dealer_id = d and user_id = auth.uid());
$$;

-- ───────────── Subscriptions & billing ─────────────
create table subscription_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price_ghs numeric(12,2) not null check (price_ghs >= 0),
  billing_period_days int not null default 30,
  listing_limit int,                       -- null = unlimited (fair use)
  grace_days int not null default 7,
  plan_features jsonb not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table dealer_subscriptions (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references dealers(id),
  plan_id uuid not null references subscription_plans(id),
  status billing_state not null default 'payment_pending',
  start_at timestamptz,
  end_at timestamptz,
  renewal_at timestamptz,
  price_snapshot numeric(12,2) not null,   -- plan price at purchase time
  plan_snapshot jsonb not null,            -- full plan copy (limits, grace) at purchase time
  auto_renew boolean not null default true,
  created_at timestamptz not null default now()
);
create index on dealer_subscriptions(dealer_id, status);

create table payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references dealer_subscriptions(id),
  provider text not null default 'hubtel',
  provider_reference text not null unique,           -- our client reference sent to Hubtel
  idempotency_key text not null unique,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'GHS',
  status payment_status not null default 'pending',
  verified_at timestamptz,
  raw_event_reference jsonb,                         -- immutable record of provider callback
  created_at timestamptz not null default now()
);

-- Webhook events are append-only; unique event id makes duplicate callbacks no-ops (AC-05)
create table payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references dealers(id),
  subscription_id uuid not null references dealer_subscriptions(id),
  payment_id uuid references payments(id),
  invoice_number text not null unique,
  amount numeric(12,2) not null,
  currency text not null default 'GHS',
  period_start timestamptz not null,
  period_end timestamptz not null,
  plan_snapshot jsonb not null,
  status text not null default 'issued',
  created_at timestamptz not null default now()
);

-- Can this dealer publish right now? (admin policy for expiry lives here)
create or replace function dealer_can_publish(d uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from dealers dl
    join dealer_subscriptions s on s.dealer_id = dl.id
    where dl.id = d and dl.status = 'active' and dl.deleted_at is null
      and s.status in ('trial','active','grace')
  );
$$;

-- ───────────── Vehicle catalogue ─────────────
create table vehicle_makes (
  id serial primary key,
  canonical_name text not null unique,
  slug text not null unique,
  aliases text[] not null default '{}',
  status text not null default 'active'
);
create table vehicle_models (
  id serial primary key,
  make_id int not null references vehicle_makes(id),
  canonical_name text not null,
  slug text not null,
  aliases text[] not null default '{}',
  vehicle_type text,                       -- sedan, suv, pickup...
  launch_priority smallint not null default 2 check (launch_priority between 1 and 3),
  status text not null default 'active',
  unique (make_id, slug)
);
create table vehicle_generations (
  id serial primary key,
  model_id int not null references vehicle_models(id),
  name text not null,                      -- 'E140', 'XV70'
  chassis_codes text[] not null default '{}',
  start_year smallint not null check (start_year between 1990 and 2030),
  end_year smallint not null check (end_year between 1990 and 2030),
  confidence fitment_confidence not null default 'unverified',
  source text,
  check (end_year >= start_year)
);
create table vehicle_variants (
  id serial primary key,
  generation_id int not null references vehicle_generations(id),
  year smallint check (year between 2000 and 2025),
  trim text,
  engine_code text,
  displacement text,
  fuel_type text,
  transmission text,
  market text                               -- us/japan/europe/korea/other
);

-- ───────────── Parts taxonomy ─────────────
create table part_categories (
  id serial primary key,
  parent_id int references part_categories(id),
  name text not null,
  slug text not null unique,
  category_attributes jsonb not null default '[]',  -- schema for dynamic listing form
  sort_order int not null default 0,
  status text not null default 'active'
);
create table parts (
  id serial primary key,
  canonical_name text not null unique,
  slug text not null unique,
  category_id int not null references part_categories(id),
  aliases text[] not null default '{}',
  attributes_schema jsonb not null default '[]',
  status text not null default 'active'
);

-- ───────────── Listings ─────────────
create table listings (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references dealers(id),
  part_id int references parts(id),
  category_id int not null references part_categories(id),
  title text not null,
  description text,
  condition part_condition not null,
  brand text,
  price_type price_type not null default 'fixed',
  price_ghs numeric(12,2),
  stock_status stock_status not null default 'in_stock',
  quantity int,
  attributes jsonb not null default '{}',           -- side/position, colour, etc.
  is_universal boolean not null default false,
  pickup_location_id uuid references dealer_locations(id),
  status listing_status not null default 'draft',
  quality_score smallint not null default 0,
  last_confirmed_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_text tsvector,
  -- AC-03: positive price unless quote-only
  constraint price_rules check (
    (price_type = 'quote_required' and price_ghs is null)
    or (price_type <> 'quote_required' and price_ghs is not null and price_ghs > 0)
  )
);
create index on listings(dealer_id);
create index on listings(category_id, status);
create index listings_search_idx on listings using gin(search_text);
create index listings_title_trgm on listings using gin(title gin_trgm_ops);

create table listing_fitments (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  model_id int not null references vehicle_models(id),
  generation_id int references vehicle_generations(id),
  year_from smallint not null check (year_from between 2000 and 2025),
  year_to smallint not null check (year_to between 2000 and 2025),
  trim text,
  engine text,
  market text,
  confidence fitment_confidence not null default 'seller_confirmed',
  check (year_to >= year_from)             -- AC-02: invalid range blocked
);
create index on listing_fitments(model_id, year_from, year_to);
create index on listing_fitments(listing_id);

create table listing_identifiers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  identifier_type text not null check (identifier_type in ('oem','interchange','chassis_code','seller_sku')),
  identifier_value text not null
);
create index on listing_identifiers(upper(identifier_value));

create table listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  storage_key text not null,
  sort_order smallint not null default 0,
  is_primary boolean not null default false
);

create or replace function listings_set_search() returns trigger language plpgsql as $$
begin
  new.search_text :=
    setweight(to_tsvector('simple', unaccent(coalesce(new.title,''))), 'A') ||
    setweight(to_tsvector('simple', unaccent(coalesce(new.brand,''))), 'B') ||
    setweight(to_tsvector('simple', unaccent(coalesce(new.description,''))), 'C');
  new.updated_at := now();
  return new;
end $$;
create trigger listings_search before insert or update on listings
  for each row execute function listings_set_search();

-- ───────────── Buyer engagement ─────────────
create table garage_vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  model_id int not null references vehicle_models(id),
  year smallint not null check (year between 2000 and 2025),
  trim text,
  engine text,
  vin_encrypted text,                      -- private; never exposed publicly
  nickname text,
  created_at timestamptz not null default now()
);

create table inquiries (
  id uuid primary key default gen_random_uuid(),
  buyer_user_id uuid references profiles(id),
  listing_id uuid references listings(id),
  dealer_id uuid not null references dealers(id),
  message text,
  buyer_phone text,
  contact_consent boolean not null default false,
  channel text not null default 'form' check (channel in ('form','call','whatsapp')),
  status inquiry_status not null default 'new',
  created_at timestamptz not null default now()
);
create index on inquiries(dealer_id, status);

create table part_requests (
  id uuid primary key default gen_random_uuid(),
  buyer_user_id uuid not null references profiles(id),
  model_id int references vehicle_models(id),
  year smallint check (year between 2000 and 2025),
  category_id int references part_categories(id),
  part_description text not null,
  part_number text,
  photo_key text,
  region_id int references regions(id),
  urgency text,
  contact_consent boolean not null default false,
  status request_status not null default 'open',
  created_at timestamptz not null default now()
);
create table offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references part_requests(id) on delete cascade,
  dealer_id uuid not null references dealers(id),
  price_ghs numeric(12,2) check (price_ghs > 0),
  condition part_condition,
  availability stock_status,
  fitment_note text,
  responded_at timestamptz not null default now(),
  unique (request_id, dealer_id)
);

create table favorites (
  user_id uuid not null references profiles(id) on delete cascade,
  listing_id uuid references listings(id) on delete cascade,
  dealer_id uuid references dealers(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((listing_id is not null) <> (dealer_id is not null)),
  primary key (user_id, created_at)
);
create unique index fav_listing_uniq on favorites(user_id, listing_id) where listing_id is not null;
create unique index fav_dealer_uniq on favorites(user_id, dealer_id) where dealer_id is not null;

-- ───────────── Trust, audit, analytics ─────────────
create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references profiles(id),
  target_type text not null check (target_type in ('listing','dealer','inquiry')),
  target_id uuid not null,
  reason text not null,
  notes text,
  status report_status not null default 'open',
  resolution text,
  created_at timestamptz not null default now()
);
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text not null,
  before_after jsonb,
  reason text,                              -- required for critical admin actions
  created_at timestamptz not null default now()
);
create table search_events (
  id bigserial primary key,
  user_id uuid,
  query text,
  model_id int,
  year smallint,
  category_id int,
  result_count int not null,
  created_at timestamptz not null default now()
);
create table app_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
