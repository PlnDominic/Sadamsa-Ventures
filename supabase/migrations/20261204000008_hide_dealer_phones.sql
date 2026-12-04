-- Dealer phone numbers must only leave the database through the rate-limited reveal functions.
-- The "dealer public read active" policy let anyone SELECT public_phone / whatsapp_phone straight from
-- /rest/v1/dealers. Keep row visibility (search joins rely on it) but take the phone columns away from
-- anon and authenticated with column privileges. Owners/staff/admins read them through dealer_private_contact().
revoke select on dealers from anon, authenticated;
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ') into cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'dealers' and column_name not in ('public_phone', 'whatsapp_phone');
  execute format('grant select (%s) on dealers to anon, authenticated', cols);
end $$;

create or replace function dealer_private_contact(p_dealer uuid)
returns table (public_phone text, whatsapp_phone text)
language sql stable security definer set search_path = public as $$
  select d.public_phone, d.whatsapp_phone from dealers d
  where d.id = p_dealer and (dealer_access(d.id) or is_admin());
$$;
revoke execute on function dealer_private_contact(uuid) from public, anon;
grant execute on function dealer_private_contact(uuid) to authenticated;
