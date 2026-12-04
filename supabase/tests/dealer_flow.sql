-- End-to-end dealer flow under RLS, mirroring the web server actions (register → trial → list → publish → buyer search).
grant usage on schema public, storage to anon, authenticated; grant all on all tables in schema public to anon, authenticated;
grant all on all tables in schema storage to anon, authenticated; grant execute on all functions in schema public to anon, authenticated;
\set ON_ERROR_STOP off
insert into auth.users(id,phone) values ('00000000-0000-0000-0000-0000000000f1','+233240000001') on conflict do nothing;
begin;
set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
\echo '--- 1 register dealer + location'
insert into dealers(id,owner_user_id,business_name,slug,public_phone,verification_status) values ('d0000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000f1','Flow Motors','flow-motors','+233240000001','pending');
insert into dealer_locations(dealer_id,city,locality,is_primary) values ('d0000000-0000-0000-0000-0000000000f1','Accra','Abossey Okai',true);
\echo '--- 2 publish BEFORE trial (expect ERROR not eligible)'
savepoint s1;
insert into listings(id,dealer_id,category_id,title,condition,price_type,price_ghs,status) values ('f0000000-0000-0000-0000-000000000001','d0000000-0000-0000-0000-0000000000f1',1,'Too early','used','fixed',10,'active');
rollback to s1;
\echo '--- 3 start trial'
select start_trial('d0000000-0000-0000-0000-0000000000f1') is not null as trial;
\echo '--- 4 draft listing + fitment + identifier + image (child tables under RLS)'
insert into listings(id,dealer_id,category_id,title,condition,price_type,price_ghs,status) values ('f0000000-0000-0000-0000-000000000002','d0000000-0000-0000-0000-0000000000f1',(select id from part_categories where slug='braking'),'Corolla brake pads','new_aftermarket','fixed',180,'draft');
insert into listing_fitments(listing_id,model_id,year_from,year_to) values ('f0000000-0000-0000-0000-000000000002',(select id from vehicle_models where slug='corolla'),2009,2013);
insert into listing_identifiers(listing_id,identifier_type,identifier_value) values ('f0000000-0000-0000-0000-000000000002','oem','04465-02220');
insert into listing_images(listing_id,storage_key,is_primary) values ('f0000000-0000-0000-0000-000000000002','d0000000-0000-0000-0000-0000000000f1/f0000000-0000-0000-0000-000000000002/0.jpg',true);
\echo '--- 5 storage: write into own folder ok, other dealer folder blocked'
insert into storage.objects(bucket_id,name) values ('listing-images','d0000000-0000-0000-0000-0000000000f1/x/0.jpg');
savepoint s2;
insert into storage.objects(bucket_id,name) values ('listing-images','d0000000-0000-0000-0000-00000000000a/x/0.jpg');
rollback to s2;
\echo '--- 6 publish'
update listings set status='active' where id='f0000000-0000-0000-0000-000000000002';
select status from listings where id='f0000000-0000-0000-0000-000000000002';
commit;
set role anon;
\echo '--- 7 anonymous buyer: Corolla 2011 finds the pads w/ image (expect 1 row), Corolla 2015 none'
select title, price_ghs, primary_image is not null as has_image from search_listings(p_model_id => (select id from vehicle_models where slug='corolla'), p_year => 2011);
select count(*) as corolla_2015 from search_listings(p_model_id => (select id from vehicle_models where slug='corolla'), p_year => 2015);
