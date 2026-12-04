-- Row Level Security: authorization is enforced in the database, never by hiding UI.

alter table profiles enable row level security;
alter table dealers enable row level security;
alter table dealer_locations enable row level security;
alter table dealer_staff enable row level security;
alter table subscription_plans enable row level security;
alter table dealer_subscriptions enable row level security;
alter table payments enable row level security;
alter table payment_events enable row level security;
alter table invoices enable row level security;
alter table listings enable row level security;
alter table listing_fitments enable row level security;
alter table listing_identifiers enable row level security;
alter table listing_images enable row level security;
alter table garage_vehicles enable row level security;
alter table inquiries enable row level security;
alter table part_requests enable row level security;
alter table offers enable row level security;
alter table favorites enable row level security;
alter table reports enable row level security;
alter table audit_logs enable row level security;
alter table search_events enable row level security;
alter table app_settings enable row level security;
alter table regions enable row level security;
alter table vehicle_makes enable row level security;
alter table vehicle_models enable row level security;
alter table vehicle_generations enable row level security;
alter table vehicle_variants enable row level security;
alter table part_categories enable row level security;
alter table parts enable row level security;

-- Public reference data: readable by all, writable by catalogue editors/admins
do $$
declare t text;
begin
  foreach t in array array['regions','vehicle_makes','vehicle_models','vehicle_generations','vehicle_variants','part_categories','parts'] loop
    execute format('create policy "%1$s public read" on %1$I for select using (true)', t);
    execute format('create policy "%1$s editor write" on %1$I for all
      using (is_staff(array[''admin'',''catalogue_editor'']::user_role[]))
      with check (is_staff(array[''admin'',''catalogue_editor'']::user_role[]))', t);
  end loop;
end $$;

-- profiles: own row (role changes are admin-only, see trigger below)
create policy "profile self read" on profiles for select using (id = auth.uid() or is_admin());
create policy "profile self update" on profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profile admin all" on profiles for all using (is_admin()) with check (is_admin());

create or replace function profiles_block_role_escalation() returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and not is_admin() then
    raise exception 'role changes require admin';
  end if;
  return new;
end $$;
create trigger profiles_no_escalation before update on profiles
  for each row execute function profiles_block_role_escalation();

-- dealers: active dealers are public (phone is exposed through a controlled RPC/view, see below)
create policy "dealer public read active" on dealers for select
  using (status = 'active' and deleted_at is null);
create policy "dealer owner read" on dealers for select using (dealer_access(id));
create policy "dealer owner insert" on dealers for insert with check (owner_user_id = auth.uid());
create policy "dealer owner update" on dealers for update using (owner_user_id = auth.uid());
create policy "dealer admin all" on dealers for all using (is_admin()) with check (is_admin());

-- Dealers cannot self-approve or change verification/status
create or replace function dealers_protect_admin_fields() returns trigger language plpgsql as $$
begin
  if not is_admin() and (
       new.status is distinct from old.status
    or new.verification_status is distinct from old.verification_status
       and not (old.verification_status in ('not_submitted','needs_info','rejected') and new.verification_status = 'pending')
  ) then
    raise exception 'status/verification are admin-controlled';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger dealers_protect before update on dealers
  for each row execute function dealers_protect_admin_fields();

-- Public view hides contact numbers (reveal is an explicit, rate-limited action)
create view public_dealers as
  select d.id, d.business_name, d.slug, d.dealer_type, d.description, d.logo_key, d.verification_status,
         l.region_id, l.city, l.locality, l.latitude, l.longitude
  from dealers d left join dealer_locations l on l.dealer_id = d.id and l.is_primary
  where d.status = 'active' and d.deleted_at is null;
grant select on public_dealers to anon, authenticated;

create policy "location public read" on dealer_locations for select
  using (exists (select 1 from dealers d where d.id = dealer_id and d.status = 'active'));
create policy "location owner all" on dealer_locations for all
  using (dealer_access(dealer_id)) with check (dealer_access(dealer_id));
create policy "location admin all" on dealer_locations for all using (is_admin()) with check (is_admin());

create policy "staff owner read" on dealer_staff for select using (dealer_access(dealer_id) or user_id = auth.uid());
create policy "staff owner manage" on dealer_staff for all
  using (exists (select 1 from dealers d where d.id = dealer_id and d.owner_user_id = auth.uid()))
  with check (exists (select 1 from dealers d where d.id = dealer_id and d.owner_user_id = auth.uid()));

-- billing: dealers read their own; plans readable when active; writes via service role/admin only
create policy "plans read active" on subscription_plans for select using (is_active or is_admin());
create policy "plans admin write" on subscription_plans for all using (is_admin()) with check (is_admin());
create policy "subs dealer read" on dealer_subscriptions for select using (dealer_access(dealer_id) or is_admin());
create policy "subs admin write" on dealer_subscriptions for all using (is_admin()) with check (is_admin());
create policy "payments dealer read" on payments for select
  using (exists (select 1 from dealer_subscriptions s where s.id = subscription_id and (dealer_access(s.dealer_id) or is_admin())));
create policy "invoices dealer read" on invoices for select using (dealer_access(dealer_id) or is_admin());
-- payment_events: no policies => service role only

-- listings: public sees active listings of publishing-eligible dealers; dealers manage their own
create policy "listing public read" on listings for select
  using (status = 'active' and dealer_can_publish(dealer_id));
create policy "listing dealer read" on listings for select using (dealer_access(dealer_id));
create policy "listing dealer insert" on listings for insert with check (dealer_access(dealer_id));
create policy "listing dealer update" on listings for update using (dealer_access(dealer_id));
create policy "listing admin all" on listings for all
  using (is_staff(array['admin','moderator']::user_role[])) with check (is_staff(array['admin','moderator']::user_role[]));

-- Activating a listing requires publishing eligibility and respects the plan listing cap
create or replace function listings_enforce_publish() returns trigger language plpgsql security definer set search_path = public as $$
declare cap int; active_count int;
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    if not dealer_can_publish(new.dealer_id) then
      raise exception 'Dealer is not eligible to publish (subscription or approval).';
    end if;
    select (s.plan_snapshot->>'listing_limit')::int into cap
      from dealer_subscriptions s where s.dealer_id = new.dealer_id and s.status in ('trial','active','grace')
      order by s.created_at desc limit 1;
    select count(*) into active_count from listings where dealer_id = new.dealer_id and status = 'active' and id <> new.id;
    if cap is not null and active_count >= cap then
      raise exception 'Active listing limit (%) reached for current plan.', cap;
    end if;
  end if;
  return new;
end $$;
create trigger listings_publish_guard before insert or update on listings
  for each row execute function listings_enforce_publish();

-- child tables inherit parent listing visibility
do $$
declare t text;
begin
  foreach t in array array['listing_fitments','listing_identifiers','listing_images'] loop
    execute format('create policy "%1$s public read" on %1$I for select
      using (exists (select 1 from listings l where l.id = listing_id and l.status = ''active'' and dealer_can_publish(l.dealer_id)))', t);
    execute format('create policy "%1$s dealer all" on %1$I for all
      using (exists (select 1 from listings l where l.id = listing_id and dealer_access(l.dealer_id)))
      with check (exists (select 1 from listings l where l.id = listing_id and dealer_access(l.dealer_id)))', t);
  end loop;
end $$;

-- buyer-owned data
create policy "garage self" on garage_vehicles for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "favorites self" on favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "requests self" on part_requests for all using (buyer_user_id = auth.uid()) with check (buyer_user_id = auth.uid());
create policy "offers buyer read" on offers for select
  using (exists (select 1 from part_requests r where r.id = request_id and r.buyer_user_id = auth.uid()));
create policy "offers dealer write" on offers for all using (dealer_access(dealer_id)) with check (dealer_access(dealer_id));

-- inquiries: buyer sees own; dealer sees theirs; guests insert via server route (service role)
create policy "inquiry buyer read" on inquiries for select using (buyer_user_id = auth.uid());
create policy "inquiry dealer read" on inquiries for select using (dealer_access(dealer_id));
create policy "inquiry buyer insert" on inquiries for insert with check (buyer_user_id = auth.uid());
create policy "inquiry dealer update" on inquiries for update using (dealer_access(dealer_id));

create policy "report insert" on reports for insert with check (reporter_id = auth.uid());
create policy "report staff" on reports for all
  using (is_staff(array['admin','moderator']::user_role[])) with check (is_staff(array['admin','moderator']::user_role[]));
create policy "audit admin read" on audit_logs for select using (is_staff(array['admin','moderator']::user_role[]));
create policy "search_events admin read" on search_events for select using (is_admin());
create policy "settings public read" on app_settings for select using (true);
create policy "settings admin write" on app_settings for all using (is_admin()) with check (is_admin());

-- Auto-create profile on signup
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, phone, email) values (new.id, new.phone, new.email) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ───────────── Search ─────────────
-- Exact-fitment search. Default (broaden=false) returns ONLY listings whose fitment covers the
-- selected model + year (or universal parts). Ranking: fitment confidence, identifier match,
-- stock, text relevance, freshness. Paid placement must never outrank exact fitment.
create or replace function search_listings(
  p_query text default null,
  p_model_id int default null,
  p_year int default null,
  p_category_id int default null,
  p_condition part_condition default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_region_id int default null,
  p_verified_only boolean default false,
  p_sort text default 'best_match',
  p_limit int default 24,
  p_offset int default 0
) returns table (
  listing_id uuid, title text, price_type price_type, price_ghs numeric, condition part_condition,
  stock_status stock_status, dealer_id uuid, dealer_name text, locality text, city text,
  verification_status verification_status, fitment_confidence fitment_confidence,
  primary_image text, updated_at timestamptz, total_count bigint
) language sql stable as $$
  with base as (
    select l.*, d.business_name, d.verification_status as dv, loc.locality, loc.city, loc.region_id,
      (select min(case f.confidence when 'catalogue_verified' then 1 when 'seller_confirmed' then 2 else 3 end)
         from listing_fitments f
         where f.listing_id = l.id and p_model_id is not null and f.model_id = p_model_id
           and (p_year is null or p_year between f.year_from and f.year_to)) as fit_rank,
      (p_query is not null and exists (select 1 from listing_identifiers i where i.listing_id = l.id
         and upper(i.identifier_value) = upper(trim(p_query)))) as id_match,
      case when p_query is null or trim(p_query) = '' then 0
           else greatest(ts_rank(l.search_text, plainto_tsquery('simple', unaccent(p_query))),
                         similarity(l.title, p_query)) end as rel
    from listings l
    join dealers d on d.id = l.dealer_id
    left join dealer_locations loc on loc.dealer_id = d.id and loc.is_primary
    where l.status = 'active' and dealer_can_publish(l.dealer_id)
      and (p_category_id is null or l.category_id = p_category_id)
      and (p_condition is null or l.condition = p_condition)
      and (p_min_price is null or l.price_ghs >= p_min_price)
      and (p_max_price is null or l.price_ghs <= p_max_price)
      and (p_region_id is null or loc.region_id = p_region_id)
      and (not p_verified_only or d.verification_status = 'verified')
  ), filtered as (
    select * from base b
    where (p_model_id is null or b.fit_rank is not null or b.is_universal)
      and (p_query is null or trim(p_query) = '' or b.id_match or b.rel > 0.1
           or b.title ilike '%' || p_query || '%')
  )
  select f.id, f.title, f.price_type, f.price_ghs, f.condition, f.stock_status, f.dealer_id,
         f.business_name, f.locality, f.city, f.dv, 
         case when f.fit_rank = 1 then 'catalogue_verified'::fitment_confidence
              when f.fit_rank = 2 then 'seller_confirmed'::fitment_confidence
              else 'unverified'::fitment_confidence end,
         (select i.storage_key from listing_images i where i.listing_id = f.id order by i.is_primary desc, i.sort_order limit 1),
         f.updated_at,
         count(*) over ()
  from filtered f
  order by
    case when p_sort = 'lowest_price' then f.price_ghs end asc nulls last,
    case when p_sort = 'newest' then f.created_at end desc,
    case when p_sort = 'recently_updated' then f.updated_at end desc,
    case when p_sort = 'best_match' then
      (case when f.fit_rank is not null then 100 - f.fit_rank * 10 else 0 end)
      + (case when f.id_match then 50 else 0 end)
      + (case f.stock_status when 'in_stock' then 10 when 'limited' then 6 when 'preorder' then 2 else -20 end)
      + f.rel * 20 + f.quality_score * 0.1
    end desc nulls last,
    f.updated_at desc
  limit least(p_limit, 50) offset p_offset;
$$;
grant execute on function search_listings to anon, authenticated;
