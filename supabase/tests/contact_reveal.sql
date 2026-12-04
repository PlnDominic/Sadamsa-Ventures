-- Contact reveal: service-role only, rate-limited, logs an inquiry; anon cannot call it or read phones.
\set ON_ERROR_STOP off
do $$ begin if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role; end if; end $$;
grant usage on schema public to service_role; grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
revoke execute on function reveal_dealer_contact(uuid,text,text,uuid), create_inquiry(uuid,text,text,boolean,text,uuid), contact_limit_exceeded(text,text,uuid,text) from public, anon, authenticated;
grant execute on function reveal_dealer_contact(uuid,text,text,uuid), create_inquiry(uuid,text,text,boolean,text,uuid) to service_role;

\echo '--- anon calling reveal directly (expect permission denied)'
set role anon; select * from reveal_dealer_contact('f0000000-0000-0000-0000-000000000002','call','h1'); reset role;
\echo '--- anon reading dealers.public_phone (expect 0 rows: no public select path to phone via view)'
set role anon; select count(*) from public_dealers; select column_name from information_schema.columns where table_name='public_dealers' and column_name like '%phone%'; reset role;
set role service_role;
\echo '--- service role reveal returns dealer numbers + logs inquiry'
select * from reveal_dealer_contact('f0000000-0000-0000-0000-000000000002','whatsapp','hashA');
\echo '--- unknown / inactive listing (expect listing_unavailable)'
select * from reveal_dealer_contact('00000000-0000-0000-0000-00000000dead','call','hashA');
\echo '--- rate limit: anon limit is 10/hour; 11th from same hash blocked'
do $$ declare i int; begin for i in 1..12 loop begin perform * from reveal_dealer_contact('f0000000-0000-0000-0000-000000000002','call','hashB'); exception when others then raise notice 'call % -> %', i, sqlerrm; end; end loop; end $$;
\echo '--- inquiry: phone without consent rejected; valid one stored'
select create_inquiry('f0000000-0000-0000-0000-000000000002','Is this still available?','+233240000099',false,'hashC');
select create_inquiry('f0000000-0000-0000-0000-000000000002','Is this still available?','+233240000099',true,'hashC') is not null as stored;
reset role;
select channel, status, count(*) from inquiries where listing_id='f0000000-0000-0000-0000-000000000002' group by 1,2 order by 1;
\echo '--- inquiry without phone now rejected (expect phone_required)'
set role service_role; select create_inquiry('f0000000-0000-0000-0000-000000000002','Is this still available?',null,true,'hashD'); reset role;
