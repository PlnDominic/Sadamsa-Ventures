-- Request-a-part flow, offers, protected offer contact, account deletion.

-- Buyer request photos (old part). Random paths; buyers write only to their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-photos', 'request-photos', true, 3145728, array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
create policy "request photos public read" on storage.objects for select using (bucket_id = 'request-photos');
create policy "request photos buyer write" on storage.objects for insert to authenticated
  with check (bucket_id = 'request-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Requests must carry consent to be shown to dealers; cap volume to deter spam.
drop policy "requests self" on part_requests;
create policy "requests buyer read" on part_requests for select using (buyer_user_id = auth.uid());
create policy "requests buyer update" on part_requests for update using (buyer_user_id = auth.uid()) with check (buyer_user_id = auth.uid());
create policy "requests buyer delete" on part_requests for delete using (buyer_user_id = auth.uid());
create policy "requests buyer insert" on part_requests for insert with check (buyer_user_id = auth.uid() and contact_consent);

create or replace function part_requests_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from part_requests where buyer_user_id = new.buyer_user_id and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'You can post up to 5 requests per day.';
  end if;
  if length(trim(new.part_description)) < 3 then raise exception 'Describe the part you need.'; end if;
  return new;
end $$;
create trigger part_requests_limit_t before insert on part_requests for each row execute function part_requests_limit();

-- Dealers who can currently publish may see OPEN requests and answer them. No buyer contact data lives on the request.
create or replace function dealer_may_answer_requests() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from dealers d where (d.owner_user_id = auth.uid() or exists (select 1 from dealer_staff s where s.dealer_id = d.id and s.user_id = auth.uid())) and dealer_can_publish(d.id));
$$;
create policy "requests dealer read open" on part_requests for select using (status in ('open','offers_received') and dealer_may_answer_requests());

create or replace function offers_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare r part_requests;
begin
  select * into r from part_requests where id = new.request_id;
  if r.id is null or r.status not in ('open','offers_received') then raise exception 'This request is no longer open.'; end if;
  if not dealer_can_publish(new.dealer_id) then raise exception 'Your subscription does not allow sending offers.'; end if;
  update part_requests set status = 'offers_received' where id = new.request_id and status = 'open';
  return new;
end $$;
create trigger offers_guard_t before insert on offers for each row execute function offers_guard();
-- offers: the unique (request_id, dealer_id) makes a dealer's reply one-per-request; buyers read via existing policy.

-- Buyer reveals a responding dealer's contact. Service-role only, same rate limit as listing reveals.
create or replace function reveal_offer_contact(p_offer uuid, p_channel text, p_client_hash text, p_user uuid)
returns table (dealer_name text, public_phone text, whatsapp_phone text, request_title text)
language plpgsql security definer set search_path = public as $$
declare o offers; r part_requests; d dealers;
begin
  if p_user is null then raise exception 'sign_in_required'; end if;
  if p_channel not in ('call','whatsapp') then raise exception 'invalid channel'; end if;
  select * into o from offers where id = p_offer;
  select * into r from part_requests where id = o.request_id and buyer_user_id = p_user;
  if o.id is null or r.id is null then raise exception 'listing_unavailable'; end if;
  if contact_limit_exceeded(p_client_hash, 'reveal', p_user, 'contact_reveal_limit_per_hour') then raise exception 'rate_limited'; end if;
  select * into d from dealers where id = o.dealer_id;
  insert into contact_events(client_hash, kind) values (p_client_hash, 'reveal');
  update part_requests set status = 'contacted' where id = r.id and status in ('open','offers_received');
  return query select d.business_name, d.public_phone, coalesce(d.whatsapp_phone, d.public_phone), r.part_description;
end $$;
revoke execute on function reveal_offer_contact(uuid,text,text,uuid) from public, anon, authenticated;
grant execute on function reveal_offer_contact(uuid,text,text,uuid) to service_role;

-- Account deletion (called by the server with the service role, then the auth user is deleted).
create or replace function delete_account_data(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from dealers where owner_user_id = p_user and deleted_at is null) then raise exception 'dealer_owner'; end if;
  delete from part_requests where buyer_user_id = p_user;        -- cascades to offers
  update inquiries set buyer_user_id = null, buyer_phone = null where buyer_user_id = p_user;
  update reports set reporter_id = null where reporter_id = p_user;
  update audit_logs set actor_id = null where actor_id = p_user;
  delete from garage_vehicles where user_id = p_user; delete from favorites where user_id = p_user;
end $$;
revoke execute on function delete_account_data(uuid) from public, anon, authenticated;
grant execute on function delete_account_data(uuid) to service_role;
