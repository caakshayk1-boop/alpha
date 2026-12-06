begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
set local storage.allow_delete_query='true';
select no_plan();
insert into auth.users(id,email) values ('55555555-5555-4555-8555-555555555555','lease@example.invalid');
create temporary table lease_fixture as select public.reserve_document_ingest(
  '55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'retained') as claim;
create function pg_temp.step(action text,has_text boolean default false) returns jsonb language sql as $$
  select public.document_ingest_step('55555555-5555-4555-8555-555555555555',
    (claim->'document'->>'id')::uuid,(claim->>'lease_token')::uuid,action,has_text) from lease_fixture;
$$;
select ok((select (claim->>'claimed')::boolean from lease_fixture),'reservation is acquired before any storage operation');
select ok((select claim->'document'->>'object_path' like '%/' || (claim->>'lease_token') || '.txt' from lease_fixture),'server token owns an isolated object path');
select is(public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'ephemeral')->>'state','in_progress','duplicate lease loser is in progress');
select is(public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'ephemeral')->>'lease_token',null::text,'loser never receives an upload/cleanup token');
select is(public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'ephemeral',true)->>'state','in_progress','explicit recovery cannot steal a live lease');
select throws_ok($$select pg_temp.step('extract',true)$$,'P0001','invalid document transition','quota/model work cannot begin before upload acknowledgement');
select throws_ok($$insert into storage.objects(bucket_id,name) select 'documents',claim->'document'->>'object_path' from lease_fixture$$,'P0001','document lease unavailable','storage insertion requires the upload phase');
select lives_ok($$select pg_temp.step('upload')$$,'owner can start exactly one upload');
select lives_ok($$insert into storage.objects(bucket_id,name) select 'documents',claim->'document'->>'object_path' from lease_fixture$$,'live owner can insert storage metadata');
select throws_ok($$select pg_temp.step('upload')$$,'P0001','invalid document transition','upload is not blindly repeated');
select lives_ok($$select pg_temp.step('uploaded'); select pg_temp.step('extract',true)$$,'acknowledged upload can atomically charge and begin extraction');
select throws_ok($$select pg_temp.step('extract',true)$$,'P0001','invalid document transition','duplicate extraction cannot charge or start twice');
select is((select count from public.usage where user_id='55555555-5555-4555-8555-555555555555' and kind='extraction'),1,'one live attempt charges quota once');

-- Crash after a provider request but before candidate insertion: no automatic
-- retry; explicit expiry recovery is bounded and supersedes the old token/path.
update public.document_ingestions set lease_until=clock_timestamp()-interval '1 second';
select is(public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'ephemeral')->>'state','recovery_required','expired work is never automatically replayed');
create temporary table old_claim as select claim from lease_fixture;
update lease_fixture set claim=public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'ephemeral',true);
select isnt((select claim->>'lease_token' from lease_fixture),(select claim->>'lease_token' from old_claim),'recovery supersedes the token');
select isnt((select claim->'document'->>'object_path' from lease_fixture),(select claim->'document'->>'object_path' from old_claim),'recovery never reuses an uncertain object path');
select is((select claim->'document'->>'retention_mode' from lease_fixture),'retained','retention mismatch on recovery cannot delete retained original');
select throws_ok($$select public.complete_document_ingest('55555555-5555-4555-8555-555555555555',(claim->'document'->>'id')::uuid,(claim->>'lease_token')::uuid,'{}','regex') from old_claim$$,'P0001','document lease unavailable','superseded worker cannot commit a candidate');
select throws_ok($$select public.document_ingest_step('55555555-5555-4555-8555-555555555555',(claim->'document'->>'id')::uuid,(claim->>'lease_token')::uuid,'cleanup') from old_claim$$,'P0001','document lease unavailable','superseded worker cannot obtain cleanup authority');
select throws_ok($$insert into storage.objects(bucket_id,name) select 'documents',claim->'document'->>'object_path' from old_claim$$,'P0001','document lease unavailable','superseded path cannot accept storage writes');
select lives_ok($$select pg_temp.step('upload'); select pg_temp.step('uploaded'); select pg_temp.step('extract',false)$$,'explicit recovery can finish a new attempt');
select lives_ok($$select public.complete_document_ingest('55555555-5555-4555-8555-555555555555',(claim->'document'->>'id')::uuid,(claim->>'lease_token')::uuid,'{"title":"Review","expiresAt":null,"amountMinor":null,"currency":null,"dateOptions":[],"requiresConfirmation":true}','unavailable') from lease_fixture$$,'candidate and final marker commit atomically');
select is((select state from public.document_ingestions),'complete','retained candidate commits a completed receipt');
select is((select count(*)::integer from public.extractions),1,'one candidate is persisted');
select is((select extraction_id from public.document_ingestions),(select id from public.extractions),'receipt names the final candidate');
select throws_ok($$update public.document_ingestions set extraction_id=null$$,'P0001','document candidate marker is final','final marker cannot be cleared after candidate commit');
select is(public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'ephemeral')->>'state','complete','complete dedupe never runs extraction again');
select is(public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'ephemeral')->'document'->>'retention_mode','retained','dedupe returns original retention');
select throws_ok($$select pg_temp.step('cleanup')$$,'P0001','document lease unavailable','retained winner cannot be cleaned by the ingestion owner');
update public.extractions set candidate_status='discarded';
select is(public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'retained',true)->>'state','complete','recovery preserves a discarded decision');
select throws_ok($$update public.extractions set candidate='{"title":"replacement"}'$$,'P0001','candidate decision is final','final document candidate payload is immutable');

-- Ephemeral cleanup crash preserves the marker, so recovery cannot spend again.
update lease_fixture set claim=public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('d',64),'image/png',12,'ephemeral');
select lives_ok($$select pg_temp.step('upload'); select pg_temp.step('uploaded'); select pg_temp.step('extract',false); select public.complete_document_ingest('55555555-5555-4555-8555-555555555555',(claim->'document'->>'id')::uuid,(claim->>'lease_token')::uuid,'{}','unavailable') from lease_fixture; select pg_temp.step('cleanup')$$,'ephemeral owner can begin cleanup after durable candidate creation');
set local request.jwt.claim.sub='55555555-5555-4555-8555-555555555555';
select lives_ok($$select public.confirm_extraction((select extraction_id from public.document_ingestions where state='cleaning'),'{"id":"57575757-5757-4575-8575-575757575757","title":"Reviewed","timezone":"UTC","renewal_cycle":"none","reminder_offsets":[],"status":"incomplete","source":"file"}')$$,'user can confirm a candidate before cleanup acknowledgement');
update public.document_ingestions set lease_until=clock_timestamp()-interval '1 second' where state='cleaning';
update lease_fixture set claim=public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('d',64),'image/png',12,'retained',true);
select ok((select claim->>'extraction_id' is not null from lease_fixture),'cleanup recovery reuses the existing marker');
select is((select candidate_status from public.extractions where id=(select (claim->>'extraction_id')::uuid from lease_fixture)),'confirmed','cleanup recovery preserves the confirmed decision');
select is((select confirmed_item_id from public.extractions where id=(select (claim->>'extraction_id')::uuid from lease_fixture)),'57575757-5757-4575-8575-575757575757'::uuid,'cleanup recovery preserves the immutable item receipt');
select throws_ok($$select pg_temp.step('upload')$$,'P0001','invalid document transition','cleanup recovery cannot upload or call a model again');
select lives_ok($$select pg_temp.step('cleanup'); select pg_temp.step('deleted')$$,'bounded cleanup recovery acknowledges deletion');
select ok((select storage_deleted_at is not null from public.documents where content_hash=repeat('d',64)),'ephemeral metadata records deletion without deleting the candidate');

update lease_fixture set claim=public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('e',64),'text/plain',12,'ephemeral');
update public.document_ingestions set lease_until=clock_timestamp()-interval '1 second' where document_id=(select (claim->'document'->>'id')::uuid from lease_fixture);
update lease_fixture set claim=public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('e',64),'text/plain',12,'ephemeral',true);
update public.document_ingestions set lease_until=clock_timestamp()-interval '1 second' where document_id=(select (claim->'document'->>'id')::uuid from lease_fixture);
update lease_fixture set claim=public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('e',64),'text/plain',12,'ephemeral',true);
update public.document_ingestions set lease_until=clock_timestamp()-interval '1 second' where document_id=(select (claim->'document'->>'id')::uuid from lease_fixture);
select is(public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('e',64),'text/plain',12,'ephemeral',true)->>'state','recovery_exhausted','only two explicit expiry recoveries are allowed');
select is((select cardinality(abandoned_paths) from public.document_ingestions where document_id=(select (claim->'document'->>'id')::uuid from lease_fixture)),2,'uncertain abandoned paths stay durably recorded and bounded');
update public.profiles set deleting=true where id='55555555-5555-4555-8555-555555555555';
select throws_ok($$select public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'retained')$$,'P0001','account unavailable','deleting fence applies even to complete dedupe');
select throws_ok($$select pg_temp.step('upload')$$,'P0001','account unavailable','deleting fence blocks every lease transition');
select throws_ok($$insert into storage.objects(bucket_id,name) select 'documents',claim->'document'->>'object_path' from lease_fixture$$,'P0001','account unavailable','deleting fence reaches storage metadata insertion');
set local role authenticated;
select throws_ok($$select * from public.document_ingestions$$,'42501',null,'client cannot read lease tokens');
select throws_ok($$select public.reserve_document_ingest('55555555-5555-4555-8555-555555555555',repeat('c',64),'text/plain',12,'retained')$$,'42501',null,'client cannot reserve or recover server work');
reset role;
select * from finish();
rollback;
