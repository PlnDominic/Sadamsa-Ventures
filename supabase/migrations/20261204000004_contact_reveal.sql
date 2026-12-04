-- Protected contact reveal + guest/buyer inquiries. Execution is service-role only: the Next.js route handler
-- supplies a salted hash of the caller's IP, so limits cannot be bypassed by calling PostgREST directly.

create table contact_events (
  id bigserial primary key,
  client_hash text not null,
  kind text not null check (kind in ('reveal','inquiry')),
  listing_id uuid references listings(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on contact_events(client_hash, kind, created_at desc);
alter table contact_events enable row level security;   -- no policies: service role only

insert into app_settings(key, value) values ('inquiry_limit_per_hour', '{"anon": 3, "user": 10}') on conflict do nothing;

create or replace function contact_limit_exceeded(p_hash text, p_kind text, p_user uuid, p_setting text) returns boolean
language plpgsql security definer set search_path = public as $$
declare lim int;
begin
  select coalesce((value->>(case when p_user is null then 'anon' else 'user' end))::int, 10) into lim from app_settings where key = p_setting;
  lim := coalesce(lim, 10);
  return (select count(*) from contact_events where client_hash = p_hash and kind = p_kind and created_at > now() - interval '1 hour') >= lim;
end $$;

create or replace function reveal_dealer_contact(p_listing uuid, p_channel text, p_client_hash text, p_user uuid default null)
returns table (dealer_name text, public_phone text, whatsapp_phone text)
language plpgsql security definer set search_path = public as $$
declare l listings; d dealers;
begin
  if p_channel not in ('call','whatsapp') then raise exception 'invalid channel'; end if;
  select * into l from listings where id = p_listing and status = 'active' and dealer_can_publish(dealer_id);
  if l.id is null then raise exception 'listing_unavailable'; end if;
  if contact_limit_exceeded(p_client_hash, 'reveal', p_user, 'contact_reveal_limit_per_hour') then raise exception 'rate_limited'; end if;
  select * into d from dealers where id = l.dealer_id;
  insert into contact_events(client_hash, kind, listing_id) values (p_client_hash, 'reveal', p_listing);
  insert into inquiries(buyer_user_id, listing_id, dealer_id, channel, status) values (p_user, p_listing, l.dealer_id, p_channel, 'buyer_contacted');
  return query select d.business_name, d.public_phone, coalesce(d.whatsapp_phone, d.public_phone);
end $$;

create or replace function create_inquiry(p_listing uuid, p_message text, p_buyer_phone text, p_consent boolean, p_client_hash text, p_user uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare l listings; iid uuid;
begin
  if length(trim(coalesce(p_message,''))) < 5 or length(p_message) > 1000 then raise exception 'invalid_message'; end if;
  if p_buyer_phone is not null and not coalesce(p_consent, false) then raise exception 'consent_required'; end if;
  select * into l from listings where id = p_listing and status = 'active' and dealer_can_publish(dealer_id);
  if l.id is null then raise exception 'listing_unavailable'; end if;
  if contact_limit_exceeded(p_client_hash, 'inquiry', p_user, 'inquiry_limit_per_hour') then raise exception 'rate_limited'; end if;
  insert into contact_events(client_hash, kind, listing_id) values (p_client_hash, 'inquiry', p_listing);
  insert into inquiries(buyer_user_id, listing_id, dealer_id, message, buyer_phone, contact_consent, channel, status)
  values (p_user, p_listing, l.dealer_id, trim(p_message), p_buyer_phone, coalesce(p_consent,false), 'form', 'sent_to_dealer') returning id into iid;
  return iid;
end $$;

revoke execute on function reveal_dealer_contact(uuid,text,text,uuid), create_inquiry(uuid,text,text,boolean,text,uuid), contact_limit_exceeded(text,text,uuid,text) from public, anon, authenticated;
grant execute on function reveal_dealer_contact(uuid,text,text,uuid), create_inquiry(uuid,text,text,boolean,text,uuid) to service_role;
