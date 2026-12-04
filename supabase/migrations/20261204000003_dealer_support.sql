-- Dealer-side support: publish-while-pending policy, safe self-registration, trials, image storage.

-- Decision: dealers may publish while verification is pending (admin can flip the setting).
-- 'dealers.status' now means account standing (active/suspended); verification is separate.
alter table dealers alter column status set default 'active';
update dealers set status = 'active' where status = 'pending_review';

create or replace function dealer_can_publish(d uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from dealers dl
    join dealer_subscriptions s on s.dealer_id = dl.id
    where dl.id = d and dl.status = 'active' and dl.deleted_at is null
      and dl.verification_status <> 'rejected'
      and (dl.verification_status in ('verified','pending','not_submitted','needs_info')
           and (dl.verification_status = 'verified'
                or coalesce((select (value->>'enabled')::boolean from app_settings where key = 'allow_publish_while_verification_pending'), false)))
      and s.status in ('trial','active','grace')
      and (s.end_at is null or s.end_at > now() or s.status = 'grace')
  );
$$;

-- A self-registering dealer can't pre-approve themselves.
drop policy "dealer owner insert" on dealers;
create policy "dealer owner insert" on dealers for insert
  with check (owner_user_id = auth.uid() and status = 'active' and verification_status in ('not_submitted','pending'));

-- Optional trial, controlled by admin setting; lets dealers publish before paid billing is live.
insert into app_settings(key, value) values ('trial', '{"enabled": true, "days": 14, "plan_name": "Starter"}')
  on conflict do nothing;

create or replace function start_trial(p_dealer uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare cfg jsonb; plan subscription_plans; sid uuid;
begin
  if not exists (select 1 from dealers where id = p_dealer and owner_user_id = auth.uid()) then
    raise exception 'Only the dealer owner can start a trial';
  end if;
  select value into cfg from app_settings where key = 'trial';
  if cfg is null or not (cfg->>'enabled')::boolean then raise exception 'Trials are not available'; end if;
  if exists (select 1 from dealer_subscriptions where dealer_id = p_dealer) then raise exception 'Trial already used'; end if;
  select * into plan from subscription_plans where is_active order by price_ghs limit 1;
  if plan.id is null then raise exception 'No active plan configured'; end if;
  insert into dealer_subscriptions(dealer_id, plan_id, status, start_at, end_at, renewal_at, price_snapshot, plan_snapshot, auto_renew)
  values (p_dealer, plan.id, 'trial', now(), now() + make_interval(days => (cfg->>'days')::int), now() + make_interval(days => (cfg->>'days')::int),
          0, jsonb_build_object('name', plan.name, 'listing_limit', plan.listing_limit, 'grace_days', plan.grace_days, 'price_ghs', plan.price_ghs), false)
  returning id into sid;
  return sid;
end $$;
grant execute on function start_trial(uuid) to authenticated;

-- Image storage: public read (thumbnails served via CDN), writes only into the dealer's own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-images', 'listing-images', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "listing images public read" on storage.objects for select using (bucket_id = 'listing-images');
create policy "listing images dealer write" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-images' and dealer_access(((storage.foldername(name))[1])::uuid));
create policy "listing images dealer delete" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-images' and dealer_access(((storage.foldername(name))[1])::uuid));
