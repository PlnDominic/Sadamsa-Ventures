\set ON_ERROR_STOP off
\echo '--- anon cannot select dealer phone (expect permission denied)'
set role anon; select public_phone from dealers limit 1; reset role;
\echo '--- authenticated non-owner cannot select dealer phone (expect permission denied)'
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',false);
select whatsapp_phone from dealers limit 1;
\echo '--- but business_name still readable (expect rows)'
select count(*) > 0 as readable from dealers where status='active';
\echo '--- non-owner via dealer_private_contact (expect 0 rows)'
select count(*) from dealer_private_contact((select id from dealers where business_name='Flow Motors'));
reset role;
\echo '--- owner via dealer_private_contact (expect 1 row)'
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1',false);
select count(*) from dealer_private_contact((select id from dealers where business_name='Flow Motors'));
reset role;
