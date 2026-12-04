\set ON_ERROR_STOP off
\echo '=== admin console tests'
insert into auth.users(id,phone) values ('00000000-0000-0000-0000-0000000000a1','+233200000099'),('00000000-0000-0000-0000-0000000000a2','+233200000098') on conflict do nothing;
insert into profiles(id,phone) values ('00000000-0000-0000-0000-0000000000a1','+233200000099'),('00000000-0000-0000-0000-0000000000a2','+233200000098') on conflict do nothing;
update profiles set phone='+233200000099' where id='00000000-0000-0000-0000-0000000000a1'; update profiles set phone='+233200000098' where id='00000000-0000-0000-0000-0000000000a2';
set session_replication_role = replica; update profiles set role='admin' where id='00000000-0000-0000-0000-0000000000a1'; update profiles set role='moderator' where id='00000000-0000-0000-0000-0000000000a2'; set session_replication_role = origin;
select id as fid from dealers where business_name='Flow Motors' \gset
select id as plan from subscription_plans limit 1 \gset
insert into listings(id,dealer_id,category_id,part_id,title,price_type,price_ghs,condition,stock_status,status) select 'a0000000-0000-0000-0000-000000000001', :'fid', (select id from part_categories limit 1), (select id from parts limit 1), 'Report me', 'fixed', 10, 'used', 'in_stock', 'active' where not exists (select 1 from listings where id='a0000000-0000-0000-0000-000000000001');
insert into reports(id,reporter_id,target_type,target_id,reason) values ('a0000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000a2','listing','a0000000-0000-0000-0000-000000000001','Counterfeit') on conflict do nothing;

\echo '--- buyer calling admin_review_dealer (expect admin_only)'
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000e1'; select admin_review_dealer(:'fid','verified','active',null); rollback;
\echo '--- moderator cannot review dealer (expect admin_only)'
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a2'; select admin_review_dealer(:'fid','verified','active',null); rollback;
\echo '--- admin reject without reason (expect reason_required)'
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1'; select admin_review_dealer(:'fid','rejected','active',''); rollback;
\echo '--- admin verifies (ok) + audit row'
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1'; select admin_review_dealer(:'fid','verified','active',null); select verification_status from dealers where id=:'fid'; select action, actor_id from audit_logs where entity_id=:'fid' order by created_at desc limit 1; commit;
\echo '--- admin grants 30 days (ok), then dealer sub state'
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1'; select admin_grant_subscription(:'fid', :'plan', 30, 'Pilot partner') is not null as ok; select status, price_snapshot from dealer_subscriptions where dealer_id=:'fid' order by created_at desc limit 1; commit;
\echo '--- moderator removes listing via report (ok); moderator cannot suspend dealer (expect admin_only)'
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a2'; select admin_resolve_report('a0000000-0000-0000-0000-0000000000c1','remove_listing','Confirmed counterfeit'); select status from listings where id='a0000000-0000-0000-0000-000000000001'; select status, resolution from reports where id='a0000000-0000-0000-0000-0000000000c1'; commit;
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a2'; select admin_resolve_report('a0000000-0000-0000-0000-0000000000c1','suspend_dealer','x y z'); rollback;
\echo '--- buyer cannot read audit logs (expect 0) / moderator can (>0)'
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000e1'; select count(*) from audit_logs; rollback;
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a2'; select count(*) > 0 as sees from audit_logs; rollback;
\echo '--- admin sets role by phone (ok); cannot change own role (expect cannot_change_self)'
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1'; select admin_set_role('+233200000098','catalogue_editor','Team change'); select role from profiles where phone='+233200000098'; select admin_set_role('+233200000099','buyer','oops'); rollback;
\echo '--- plan edit is audited'
begin; set local role authenticated; set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1'; update subscription_plans set price_ghs = price_ghs + 1 where id=:'plan'; select count(*) from audit_logs where entity_type='subscription_plans'; rollback;
