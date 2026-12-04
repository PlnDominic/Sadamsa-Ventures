-- Dealers may only move an inquiry's status (to responded / fulfilled / closed); everything else is immutable to them.
create or replace function inquiries_dealer_update_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if is_staff(array['admin','moderator']::user_role[]) or auth.uid() is null then return new; end if;   -- service role / staff
  if (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
    raise exception 'Only the inquiry status can be changed';
  end if;
  if new.status is distinct from old.status and new.status not in ('dealer_responded','fulfilled','closed') then
    raise exception 'Invalid status change';
  end if;
  return new;
end $$;
drop trigger if exists inquiries_guard on inquiries;
create trigger inquiries_guard before update on inquiries for each row execute function inquiries_dealer_update_guard();
create index if not exists inquiries_dealer_created on inquiries(dealer_id, created_at desc);
