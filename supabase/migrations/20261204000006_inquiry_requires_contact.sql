-- There is no in-app chat in v1, so a form enquiry is only useful if the dealer can reach the buyer.
-- Require a phone number AND explicit consent for every form enquiry (signed in or not).
create or replace function create_inquiry(p_listing uuid, p_message text, p_buyer_phone text, p_consent boolean, p_client_hash text, p_user uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare l listings; iid uuid;
begin
  if length(trim(coalesce(p_message,''))) < 5 or length(p_message) > 1000 then raise exception 'invalid_message'; end if;
  if p_buyer_phone is null or length(trim(p_buyer_phone)) = 0 then raise exception 'phone_required'; end if;
  if not coalesce(p_consent, false) then raise exception 'consent_required'; end if;
  select * into l from listings where id = p_listing and status = 'active' and dealer_can_publish(dealer_id);
  if l.id is null then raise exception 'listing_unavailable'; end if;
  if contact_limit_exceeded(p_client_hash, 'inquiry', p_user, 'inquiry_limit_per_hour') then raise exception 'rate_limited'; end if;
  insert into contact_events(client_hash, kind, listing_id) values (p_client_hash, 'inquiry', p_listing);
  insert into inquiries(buyer_user_id, listing_id, dealer_id, message, buyer_phone, contact_consent, channel, status)
  values (p_user, p_listing, l.dealer_id, trim(p_message), p_buyer_phone, true, 'form', 'sent_to_dealer') returning id into iid;
  return iid;
end $$;
revoke execute on function create_inquiry(uuid,text,text,boolean,text,uuid) from public, anon, authenticated;
grant execute on function create_inquiry(uuid,text,text,boolean,text,uuid) to service_role;
