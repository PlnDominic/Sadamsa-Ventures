-- DB-level acceptance tests mapped to the concept doc (AC-xx). Run against a scratch DB after migrations+seed.
-- Supabase grants table privileges to anon/authenticated by default; mimic that locally:
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;

\set ON_ERROR_STOP off
-- fixtures (superuser)
insert into auth.users(id,phone) values
 ('00000000-0000-0000-0000-0000000000a1','+233200000001'),  -- dealer A owner
 ('00000000-0000-0000-0000-0000000000b2','+233200000002');  -- dealer B owner
set session_replication_role = replica; update profiles set role='dealer'; set session_replication_role = origin;
insert into dealers(id,owner_user_id,business_name,slug,public_phone,status) values
 ('d0000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a1','Dealer A','dealer-a','+233200000001','active'),
 ('d0000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-0000000000b2','Dealer B','dealer-b','+233200000002','active');
insert into dealer_locations(dealer_id,city,locality,is_primary) values
 ('d0000000-0000-0000-0000-00000000000a','Accra','Abossey Okai',true);
insert into dealer_subscriptions(dealer_id,plan_id,status,price_snapshot,plan_snapshot,start_at,end_at)
 select 'd0000000-0000-0000-0000-00000000000a', id, 'active', price_ghs, jsonb_build_object('listing_limit',2), now(), now()+interval '30 days' from subscription_plans limit 1;
insert into dealer_subscriptions(dealer_id,plan_id,status,price_snapshot,plan_snapshot)
 select 'd0000000-0000-0000-0000-00000000000b', id, 'expired', price_ghs, '{}' from subscription_plans limit 1;

-- Listing: Corolla 2010-2014 (seller-confirmed) and Camry 2012; one alternator each
insert into listings(id,dealer_id,category_id,title,condition,price_type,price_ghs,status) values
 ('11111111-1111-1111-1111-111111111111','d0000000-0000-0000-0000-00000000000a',(select id from part_categories where slug='electricals'),'Corolla alternator','used','fixed',1250.50,'active'),
 ('22222222-2222-2222-2222-222222222222','d0000000-0000-0000-0000-00000000000a',(select id from part_categories where slug='electricals'),'Camry alternator','used','fixed',900,'active');
insert into listing_fitments(listing_id,model_id,year_from,year_to) values
 ('11111111-1111-1111-1111-111111111111',(select id from vehicle_models where slug='corolla'),2010,2014),
 ('22222222-2222-2222-2222-222222222222',(select id from vehicle_models where slug='camry'),2012,2012);
insert into listing_identifiers(listing_id,identifier_type,identifier_value) values ('11111111-1111-1111-1111-111111111111','oem','27060-0T060');

\echo '--- AC-01: Corolla 2012 returns only Corolla listing (expect 1 row: Corolla alternator)'
select title, fitment_confidence from search_listings(p_model_id => (select id from vehicle_models where slug='corolla'), p_year => 2012);
\echo '--- AC-01b: Corolla 2016 returns nothing (expect 0 rows; year range respected, no silent inference)'
select title from search_listings(p_model_id => (select id from vehicle_models where slug='corolla'), p_year => 2016);
\echo '--- OEM exact match (expect 1 row)'
select title from search_listings(p_query => '27060-0t060');

\echo '--- AC-02: invalid year range blocked (expect ERROR check constraint)'
insert into listing_fitments(listing_id,model_id,year_from,year_to) values ('11111111-1111-1111-1111-111111111111',1,2014,2010);
\echo '--- AC-02b: year outside 2000-2025 blocked (expect ERROR)'
insert into listing_fitments(listing_id,model_id,year_from,year_to) values ('11111111-1111-1111-1111-111111111111',1,1998,2001);
\echo '--- AC-03: zero price blocked unless quote (expect ERROR)'
insert into listings(dealer_id,category_id,title,condition,price_type,price_ghs) values ('d0000000-0000-0000-0000-00000000000a',1,'x','used','fixed',0);
\echo '--- AC-03b: GHS 1250.50 stored numerically'
select price_ghs, pg_typeof(price_ghs) from listings where id='11111111-1111-1111-1111-111111111111';

\echo '--- AC-04/10: dealer with expired sub cannot activate listing (expect ERROR not eligible)'
insert into listings(dealer_id,category_id,title,condition,price_type,price_ghs,status) values ('d0000000-0000-0000-0000-00000000000b',1,'B part','used','fixed',10,'active');
\echo '--- Plan cap: Dealer A cap=2, third active listing blocked (expect ERROR limit reached)'
insert into listings(dealer_id,category_id,title,condition,price_type,price_ghs,status) values ('d0000000-0000-0000-0000-00000000000a',1,'third','used','fixed',10,'active');

\echo '--- AC-12: left/right variants via attributes'
update listings set attributes='{"side":"left"}' where id='22222222-2222-2222-2222-222222222222';
select attributes from listings where id='22222222-2222-2222-2222-222222222222';

-- RLS checks as an authenticated dealer B (cannot touch Dealer A's listing)
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
\echo '--- AC-14: dealer B updating dealer A listing (expect UPDATE 0)'
update listings set price_ghs = 1 where id='11111111-1111-1111-1111-111111111111';
\echo '--- dealer B self-approving verification (expect ERROR admin-controlled)'
update dealers set verification_status='verified' where id='d0000000-0000-0000-0000-00000000000b';
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
\echo '--- dealer B role escalation (expect ERROR role changes require admin)'
update profiles set role='admin' where id='00000000-0000-0000-0000-0000000000b2';
rollback;

-- Anonymous visitor: sees active listings of eligible dealers only, no dealer phone column via view
begin;
set local role anon;
\echo '--- anon sees active listings (expect 2: Dealer A only; Dealer B has none active)'
select count(*) from listings;
\echo '--- anon cannot read payments (expect permission/0 rows)'
select count(*) from payments;
\echo '--- public_dealers exposes no phone (columns):'
select string_agg(column_name, ',') from information_schema.columns where table_name='public_dealers';
rollback;

-- Dealer self-registration safety (new)
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
\echo '--- dealer inserting self as verified (expect ERROR row-level security)'
insert into dealers(owner_user_id,business_name,slug,public_phone,verification_status) values ('00000000-0000-0000-0000-0000000000b2','Evil','evil','+233200000002','verified');
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
\echo '--- legit registration (pending verification) allowed, then start_trial works once'
insert into dealers(owner_user_id,business_name,slug,public_phone,verification_status) values ('00000000-0000-0000-0000-0000000000b2','Ok Shop','ok-shop','+233200000002','pending');
select start_trial((select id from dealers where slug='ok-shop')) is not null as trial_started;
\echo '--- second trial (expect ERROR Trial already used)'
select start_trial((select id from dealers where slug='ok-shop'));
rollback;
\echo '--- dealer_can_publish: pending-verification dealer with trial is eligible'
begin;
insert into dealers(id,owner_user_id,business_name,slug,public_phone,verification_status) values ('d0000000-0000-0000-0000-0000000000cc','00000000-0000-0000-0000-0000000000b2','Pending Co','pending-co','+233200000002','pending');
insert into dealer_subscriptions(dealer_id,plan_id,status,price_snapshot,plan_snapshot,end_at) select 'd0000000-0000-0000-0000-0000000000cc',id,'trial',0,'{}',now()+interval '5 days' from subscription_plans limit 1;
select dealer_can_publish('d0000000-0000-0000-0000-0000000000cc') as eligible_when_setting_on;
update app_settings set value='{"enabled":false}' where key='allow_publish_while_verification_pending';
select dealer_can_publish('d0000000-0000-0000-0000-0000000000cc') as eligible_when_setting_off;
rollback;
