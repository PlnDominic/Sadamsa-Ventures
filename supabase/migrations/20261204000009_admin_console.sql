-- Admin console: every critical action goes through a role-checked function that writes an audit log in the
-- same transaction. A reason is mandatory for anything that restricts a dealer or listing.

create or replace function admin_audit(p_action text, p_entity text, p_id text, p_data jsonb, p_reason text) returns void
language sql security definer set search_path = public as $$
  insert into audit_logs(actor_id, action, entity_type, entity_id, before_after, reason) values (auth.uid(), p_action, p_entity, p_id, p_data, p_reason);
$$;
revoke execute on function admin_audit(text,text,text,jsonb,text) from public, anon, authenticated;

create or replace function admin_review_dealer(p_dealer uuid, p_verification verification_status, p_status dealer_status, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare d dealers;
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  select * into d from dealers where id = p_dealer for update;
  if d.id is null then raise exception 'not_found'; end if;
  if (p_verification in ('rejected','needs_info') or p_status = 'suspended') and length(trim(coalesce(p_reason,''))) < 3 then raise exception 'reason_required'; end if;
  update dealers set verification_status = p_verification, status = p_status where id = p_dealer;
  perform admin_audit('dealer_review', 'dealer', p_dealer::text,
    jsonb_build_object('before', jsonb_build_object('verification', d.verification_status, 'status', d.status), 'after', jsonb_build_object('verification', p_verification, 'status', p_status)), p_reason);
end $$;

create or replace function admin_grant_subscription(p_dealer uuid, p_plan uuid, p_days int, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare pl subscription_plans; sid uuid;
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  if p_days < 1 or p_days > 366 then raise exception 'invalid_days'; end if;
  if length(trim(coalesce(p_reason,''))) < 3 then raise exception 'reason_required'; end if;
  select * into pl from subscription_plans where id = p_plan;
  if pl.id is null then raise exception 'not_found'; end if;
  update dealer_subscriptions set status = 'cancelled' where dealer_id = p_dealer and status in ('trial','active','grace','past_due','payment_pending');
  insert into dealer_subscriptions(dealer_id, plan_id, status, start_at, end_at, renewal_at, price_snapshot, plan_snapshot, auto_renew)
  values (p_dealer, pl.id, 'active', now(), now() + make_interval(days => p_days), now() + make_interval(days => p_days), 0, to_jsonb(pl), false) returning id into sid;
  perform admin_audit('grant_subscription', 'dealer', p_dealer::text, jsonb_build_object('plan', pl.name, 'days', p_days, 'subscription', sid), p_reason);
  return sid;
end $$;

create or replace function admin_resolve_report(p_report uuid, p_action text, p_resolution text)
returns void language plpgsql security definer set search_path = public as $$
declare r reports; lid uuid; did uuid;
begin
  if not is_staff(array['admin','moderator']::user_role[]) then raise exception 'staff_only'; end if;
  if p_action not in ('dismiss','remove_listing','suspend_dealer','note') then raise exception 'invalid_action'; end if;
  select * into r from reports where id = p_report for update;
  if r.id is null then raise exception 'not_found'; end if;
  if p_action <> 'dismiss' and length(trim(coalesce(p_resolution,''))) < 3 then raise exception 'reason_required'; end if;
  if r.target_type = 'listing' then lid := r.target_id; select dealer_id into did from listings where id = lid; end if;
  if r.target_type = 'dealer' then did := r.target_id; end if;
  if p_action = 'remove_listing' then
    if lid is null then raise exception 'not_a_listing'; end if;
    update listings set status = 'removed' where id = lid;
  elsif p_action = 'suspend_dealer' then
    if not is_admin() then raise exception 'admin_only'; end if;
    if did is null then raise exception 'no_dealer'; end if;
    update dealers set status = 'suspended' where id = did;
  end if;
  update reports set status = case p_action when 'dismiss' then 'dismissed' else 'actioned' end::report_status, resolution = nullif(trim(p_resolution), '') where id = p_report;
  perform admin_audit('report_' || p_action, r.target_type, r.target_id::text, jsonb_build_object('report', p_report), p_resolution);
end $$;

create or replace function admin_set_role(p_phone text, p_role user_role, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare t profiles;
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  if length(trim(coalesce(p_reason,''))) < 3 then raise exception 'reason_required'; end if;
  select * into t from profiles where phone = p_phone and deleted_at is null;
  if t.id is null then raise exception 'not_found'; end if;
  if t.id = auth.uid() then raise exception 'cannot_change_self'; end if;
  update profiles set role = p_role where id = t.id;
  perform admin_audit('set_role', 'profile', t.id::text, jsonb_build_object('before', t.role, 'after', p_role), p_reason);
end $$;

-- plan and setting edits are plain admin writes, but still leave a trail
create or replace function audit_row_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into audit_logs(actor_id, action, entity_type, entity_id, before_after)
  values (auth.uid(), tg_op, tg_table_name, coalesce((to_jsonb(new)->>'id'), (to_jsonb(new)->>'key')), jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new)));
  return new;
end $$;
drop trigger if exists plans_audit on subscription_plans;
create trigger plans_audit after insert or update on subscription_plans for each row execute function audit_row_change();
drop trigger if exists settings_audit on app_settings;
create trigger settings_audit after insert or update on app_settings for each row execute function audit_row_change();

revoke execute on function admin_review_dealer(uuid,verification_status,dealer_status,text), admin_grant_subscription(uuid,uuid,int,text),
  admin_resolve_report(uuid,text,text), admin_set_role(text,user_role,text) from public, anon;
grant execute on function admin_review_dealer(uuid,verification_status,dealer_status,text), admin_grant_subscription(uuid,uuid,int,text),
  admin_resolve_report(uuid,text,text), admin_set_role(text,user_role,text) to authenticated;
