-- Request-a-part: buyer posts, dealer answers, buyer reveals contact; privacy + abuse limits.
do $$ begin if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role; end if; end $$;
grant usage on schema public, storage to anon, authenticated, service_role; grant all on all tables in schema public to anon, authenticated, service_role; grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all tables in schema storage to anon, authenticated; grant execute on all functions in schema public to anon, authenticated, service_role;
revoke execute on function reveal_offer_contact(uuid,text,text,uuid), delete_account_data(uuid) from public, anon, authenticated;
grant execute on function reveal_offer_contact(uuid,text,text,uuid), delete_account_data(uuid) to service_role;
\set ON_ERROR_STOP off
insert into auth.users(id,phone) values ('00000000-0000-0000-0000-0000000000e1','+233240000011'), ('00000000-0000-0000-0000-0000000000e2','+233240000012') on conflict do nothing;
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
\echo '--- buyer posts request WITHOUT consent (expect RLS error)'
savepoint a; insert into part_requests(id,buyer_user_id,model_id,year,category_id,part_description,contact_consent) values ('e0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000e1',1,2012,1,'Alternator for Corolla',false); rollback to a;
\echo '--- buyer posts request with consent (ok)'
insert into part_requests(id,buyer_user_id,model_id,year,category_id,part_description,contact_consent) values ('e0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000e1',1,2012,1,'Alternator for Corolla',true);
\echo '--- spam: 5 more in a day -> 6th blocked'
do $$ declare i int; begin for i in 2..6 loop begin insert into part_requests(buyer_user_id,part_description,contact_consent) values ('00000000-0000-0000-0000-0000000000e1','Part '||i,true); exception when others then raise notice 'request % -> %', i, sqlerrm; end; end loop; end $$;
commit;
\echo '--- unrelated buyer cannot see it (expect 0)'
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e2'; select count(*) from part_requests where id='e0000000-0000-0000-0000-000000000001'; rollback;
\echo '--- dealer F1 (trial) sees open request (expect 1) and sends offer'
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select count(*) as dealer_sees from part_requests where id='e0000000-0000-0000-0000-000000000001';
insert into offers(id,request_id,dealer_id,price_ghs,condition,availability,fitment_note) values ('0f000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001','d0000000-0000-0000-0000-0000000000f1',450,'used','in_stock','Fits 2009-2013');
\echo '--- duplicate offer (expect unique violation)'
savepoint b; insert into offers(request_id,dealer_id,price_ghs) values ('e0000000-0000-0000-0000-000000000001','d0000000-0000-0000-0000-0000000000f1',400); rollback to b;
commit;
select status from part_requests where id='e0000000-0000-0000-0000-000000000001';
\echo '--- dealer WITHOUT eligibility cannot see requests (dealer owner of expired sub: expect 0)'
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2'; select count(*) from part_requests; rollback;
\echo '--- buyer sees the offer; other buyer does not'
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1'; select count(*) as buyer_offers from offers; rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e2'; select count(*) as other_buyer_offers from offers; rollback;
\echo '--- reveal: wrong buyer denied, owner gets numbers, request -> contacted'
set role service_role;
select * from reveal_offer_contact('0f000000-0000-0000-0000-000000000001','call','hE2','00000000-0000-0000-0000-0000000000e2');
select dealer_name, public_phone from reveal_offer_contact('0f000000-0000-0000-0000-000000000001','call','hE1','00000000-0000-0000-0000-0000000000e1');
reset role; select status from part_requests where id='e0000000-0000-0000-0000-000000000001';
\echo '--- delete_account_data: blocked for dealer owners; ok for buyer'
set role service_role; select delete_account_data('00000000-0000-0000-0000-0000000000f1'); select delete_account_data('00000000-0000-0000-0000-0000000000e1'); reset role;
select (select count(*) from part_requests where buyer_user_id='00000000-0000-0000-0000-0000000000e1') as requests_left;
