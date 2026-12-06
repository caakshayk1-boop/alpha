begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();

insert into auth.users(id,email) values
  ('66666666-6666-4666-8666-666666666666','candidate-a@example.invalid'),
  ('77777777-7777-4777-8777-777777777777','candidate-b@example.invalid'),
  ('88888888-8888-4888-8888-888888888888','candidate-quota@example.invalid');
insert into public.documents(id,user_id,object_path,mime_type,size_bytes) values
  ('60000000-0000-4000-8000-000000000001','66666666-6666-4666-8666-666666666666',
   '66666666-6666-4666-8666-666666666666/candidate.txt','text/plain',12);
insert into public.extractions(id,user_id,candidate,adapter,candidate_status,document_id,provider_event_id) values
  ('60000000-0000-4000-8000-000000000011','66666666-6666-4666-8666-666666666666','{"title":"Review only"}','regex','needs_review','60000000-0000-4000-8000-000000000001','candidate-confirm'),
  ('60000000-0000-4000-8000-000000000012','66666666-6666-4666-8666-666666666666','{}','model','needs_review',null,'candidate-discard'),
  ('60000000-0000-4000-8000-000000000013','66666666-6666-4666-8666-666666666666','{}','unavailable','failed',null,null),
  ('60000000-0000-4000-8000-000000000014','66666666-6666-4666-8666-666666666666','{}','regex','needs_review',null,null),
  ('60000000-0000-4000-8000-000000000015','66666666-6666-4666-8666-666666666666','{}','regex','needs_review',null,null),
  ('70000000-0000-4000-8000-000000000011','77777777-7777-4777-8777-777777777777','{"title":"B private"}','regex','needs_review',null,null),
  ('80000000-0000-4000-8000-000000000011','88888888-8888-4888-8888-888888888888','{}','regex','needs_review',null,null);
insert into public.inbound_receipts(provider_event_id,user_id,status) values
  ('candidate-confirm','66666666-6666-4666-8666-666666666666','processing'),
  ('candidate-discard','66666666-6666-4666-8666-666666666666','processing');

create function pg_temp.item_payload(p_id uuid default '60000000-0000-4000-8000-000000000021') returns jsonb
language sql as $$
  select jsonb_build_object('id',p_id,'title','Explicit save','expires_at','2099-01-31','timezone','UTC',
    'amount_minor',12345,'currency','MYR','category','insurance','provider','Provider','reference_number','REF',
    'renewal_cycle','annual','cycle_months',null,'anchor_day',31,'reminder_offsets',jsonb_build_array(7,0),
    'status','active','source','email','notes','Reviewed');
$$;
select is((select count(*)::integer from public.items),0,'candidate extraction never auto-saves an item');
select is((select count(*)::integer from public.item_events),0,'review-only candidates create no events');

set local role authenticated;
set local request.jwt.claim.sub='66666666-6666-4666-8666-666666666666';
select is((select count(*)::integer from public.extractions),5,'A reads only its inbox candidates');
select results_eq(
  $$select id,candidate,adapter,candidate_status,document_id from public.extractions where id='60000000-0000-4000-8000-000000000011'$$,
  $$values ('60000000-0000-4000-8000-000000000011'::uuid,'{"title":"Review only"}'::jsonb,'regex'::text,'needs_review'::text,'60000000-0000-4000-8000-000000000001'::uuid)$$,
  'inbox SELECT exposes the original candidate and document metadata');
select ok((select created_at is not null from public.extractions where id='60000000-0000-4000-8000-000000000011'),'inbox creation time is readable');
select throws_ok($$select user_id from public.extractions$$,'42501',null,'owner column is outside the inbox projection');
select throws_ok($$select provider_event_id from public.extractions$$,'42501',null,'provider event IDs are server-only');
select throws_ok($$select confirmed_item_id from public.extractions$$,'42501',null,'confirmation receipt is read through the RPC');
select throws_ok($$insert into public.extractions(user_id,candidate,adapter) values(auth.uid(),'{}','regex')$$,'42501',null,'client cannot insert candidates');
select throws_ok($$update public.extractions set candidate_status='discarded'$$,'42501',null,'client cannot update its candidates directly');
select throws_ok($$delete from public.extractions$$,'42501',null,'client cannot delete candidates directly');
select throws_ok($$select public.confirm_extraction('70000000-0000-4000-8000-000000000011',pg_temp.item_payload())$$,'P0001','candidate not found','definer confirmation cannot cross accounts');
select throws_ok($$select public.discard_extraction('70000000-0000-4000-8000-000000000011')$$,'P0001','candidate not found','definer discard cannot cross accounts');
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000099',pg_temp.item_payload())$$,'P0001','candidate not found','missing candidate fails closed');
select throws_ok($$select public.discard_extraction(null)$$,'P0001','candidate not found','null candidate fails closed');

select throws_ok(format('select public.confirm_extraction(%L,%L::jsonb)',
  '60000000-0000-4000-8000-000000000014',payload),'22023','invalid item payload',label)
from (values
  (null::jsonb,'SQL null body rejected'),
  ('null'::jsonb,'JSON null body rejected'),
  ('[]'::jsonb,'array body rejected'),
  ('{}'::jsonb,'missing required fields rejected'),
  (pg_temp.item_payload() || '{"user_id":"77777777-7777-4777-8777-777777777777"}','owner injection rejected'),
  (pg_temp.item_payload() || '{"history":[{"type":"renewed"}]}','client history rejected'),
  (pg_temp.item_payload() || '{"created_at":"2000-01-01"}','server timestamp injection rejected'),
  (pg_temp.item_payload() || '{"title":123}','numeric title rejected'),
  (pg_temp.item_payload() || '{"notes":{}}','object notes rejected'),
  (pg_temp.item_payload() || '{"id":null}','null identity rejected'),
  (pg_temp.item_payload() || '{"id":"bad"}','malformed UUID rejected'),
  (pg_temp.item_payload() || '{"expires_at":"2099-01-31T00:00:00Z"}','timestamp expiry rejected'),
  (pg_temp.item_payload() || '{"amount_minor":"12345"}','string money rejected'),
  (pg_temp.item_payload() || '{"amount_minor":1.5}','fractional money rejected'),
  (pg_temp.item_payload() || '{"anchor_day":1.5}','fractional anchor rejected'),
  (pg_temp.item_payload() || '{"reminder_offsets":"{7,0}"}','string reminders rejected'),
  (pg_temp.item_payload() || '{"reminder_offsets":["7"]}','string reminder member rejected'),
  (pg_temp.item_payload() || '{"reminder_offsets":[null]}','null reminder member rejected'),
  (pg_temp.item_payload() || '{"reminder_offsets":[[7]]}','nested reminders rejected')
) invalid(payload,label);
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000014',pg_temp.item_payload() || '{"timezone":"Not/AZone"}')$$,'P0001','invalid timezone','existing timezone trigger applies');
select throws_ok(format('select public.confirm_extraction(%L,%L::jsonb)',
  '60000000-0000-4000-8000-000000000014',payload),'23514',null,label)
from (values
  (pg_temp.item_payload() || '{"title":" "}','existing blank title constraint applies'),
  (pg_temp.item_payload() || '{"amount_minor":9007199254740992}','existing safe money limit applies'),
  (pg_temp.item_payload() || '{"currency":null}','money/currency pairing applies'),
  (pg_temp.item_payload() || '{"expires_at":null}','expiry/status pairing applies'),
  (pg_temp.item_payload() || '{"renewal_cycle":"custom","cycle_months":null}','recurrence constraint applies'),
  (pg_temp.item_payload() || '{"anchor_day":32}','anchor range applies'),
  (pg_temp.item_payload() || '{"reminder_offsets":[3651]}','reminder range applies'),
  (pg_temp.item_payload() || '{"source":"model"}','source enum applies'),
  (pg_temp.item_payload() || '{"status":"confirmed"}','item status enum applies')
) invalid(payload,label);
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000014',pg_temp.item_payload() || '{"expires_at":"2099-02-30"}')$$,'22008',null,'impossible date fails typed decoding');
select is((select candidate_status from public.extractions where id='60000000-0000-4000-8000-000000000014'),'needs_review','invalid payload leaves candidate pending');
select is((select count(*)::integer from public.items),0,'invalid payloads roll back all item inserts');
select is((select count(*)::integer from public.item_events),0,'invalid payloads roll back events');
select is((select count(*)::integer from public.reminders),0,'invalid payloads roll back reminders');

-- Force failure at the last write, after item/event/reminder triggers have run.
-- This proves atomicity rather than merely validation before any insertion.
reset role;
create function pg_temp.fail_confirmation_marker() returns trigger language plpgsql as $$
begin
  if new.id='60000000-0000-4000-8000-000000000014' and new.candidate_status='confirmed' then
    raise exception 'test marker failure';
  end if;
  return new;
end $$;
create trigger test_marker_failure before update on public.extractions
  for each row execute function pg_temp.fail_confirmation_marker();
set local role authenticated;
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000014',pg_temp.item_payload())$$,
  'P0001','test marker failure','marker failure aborts the complete save transaction');
select is((select count(*)::integer from public.items),0,'marker failure rolls back inserted item');
select is((select count(*)::integer from public.item_events),0,'marker failure rolls back created event');
select is((select count(*)::integer from public.reminders),0,'marker failure rolls back materialized reminders');
select is((select candidate_status from public.extractions where id='60000000-0000-4000-8000-000000000014'),'needs_review','marker failure preserves pending candidate');
reset role;
drop trigger test_marker_failure on public.extractions;
set local role authenticated;

select is(public.confirm_extraction('60000000-0000-4000-8000-000000000011',pg_temp.item_payload()),
  '{"itemId":"60000000-0000-4000-8000-000000000021","status":"confirmed"}'::jsonb,'explicit save returns exact confirmation receipt');
select is((select candidate_status from public.extractions where id='60000000-0000-4000-8000-000000000011'),'confirmed','save atomically confirms the candidate');
select results_eq(
  $$select id,user_id,title,expires_at,timezone,amount_minor,currency,category,provider,reference_number,renewal_cycle,cycle_months,anchor_day,reminder_offsets,status,source,notes from public.items$$,
  $$values ('60000000-0000-4000-8000-000000000021'::uuid,'66666666-6666-4666-8666-666666666666'::uuid,'Explicit save'::text,'2099-01-31'::date,'UTC'::text,12345::bigint,'MYR'::text,'insurance'::text,'Provider'::text,'REF'::text,'annual'::text,null::integer,31,array[7,0],'active'::text,'email'::text,'Reviewed'::text)$$,
  'snake_case item fields are preserved and ownership comes from Auth');
select is((select count(*)::integer from public.item_events where type='created'),1,'save uses existing event trigger exactly once');
select results_eq($$select offset_days,expiry_date,state from public.reminders order by offset_days$$,
  $$values (-7,'2099-01-31'::date,'pending'::text),(-1,'2099-01-31'::date,'pending'::text),(0,'2099-01-31'::date,'pending'::text),(7,'2099-01-31'::date,'pending'::text)$$,
  'save uses existing reminder trigger and overdue offsets');
select is(public.confirm_extraction('60000000-0000-4000-8000-000000000011',
  pg_temp.item_payload('60000000-0000-4000-8000-000000000022') || '{"title":"Changed retry"}'),
  '{"itemId":"60000000-0000-4000-8000-000000000021","status":"confirmed"}'::jsonb,'changed retry returns original item ID');
select is(public.confirm_extraction('60000000-0000-4000-8000-000000000011',null)->>'itemId',
  '60000000-0000-4000-8000-000000000021','receipt lookup ignores even an invalid retry payload');
select is((select title from public.items),'Explicit save','retry never mutates original item');
select is((select count(*)::integer from public.items),1,'retry never creates another item');
select is((select count(*)::integer from public.item_events),1,'retry never writes another event');
select is((select count(*)::integer from public.reminders),4,'retry never replaces reminders');
select throws_ok($$select public.discard_extraction('60000000-0000-4000-8000-000000000011')$$,
  'P0001','confirmed candidate cannot be discarded','confirmed candidate cannot discard');
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000014',pg_temp.item_payload())$$,
  '23505',null,'existing item ID never overwrites an item');
select is((select candidate_status from public.extractions where id='60000000-0000-4000-8000-000000000014'),'needs_review','identity collision rolls back candidate marker');

select is(public.discard_extraction('60000000-0000-4000-8000-000000000012'),'{"status":"discarded"}'::jsonb,'discard returns exact result');
select is(public.discard_extraction('60000000-0000-4000-8000-000000000012'),'{"status":"discarded"}'::jsonb,'discard is idempotent');
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000012',pg_temp.item_payload())$$,
  'P0001','candidate cannot be confirmed','discarded candidate cannot confirm');
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000013',pg_temp.item_payload())$$,
  'P0001','candidate cannot be confirmed','failed candidate cannot confirm');
select is(public.discard_extraction('60000000-0000-4000-8000-000000000013'),'{"status":"discarded"}'::jsonb,'failed extraction may be explicitly discarded');
select is((select count(*)::integer from public.items),1,'discard and failures never create items');

set local request.jwt.claim.sub='77777777-7777-4777-8777-777777777777';
select is((select count(*)::integer from public.extractions),1,'B reads only its own candidate');
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000011',null)$$,
  'P0001','candidate not found','confirmed retry cannot disclose another owner receipt');
select is((select candidate_status from public.extractions),'needs_review','cross-account RPC attempts left B unchanged');
select is(public.confirm_extraction('70000000-0000-4000-8000-000000000011',
  pg_temp.item_payload('70000000-0000-4000-8000-000000000021') ||
  '{"expires_at":null,"anchor_day":null,"amount_minor":null,"currency":null,"status":"incomplete","reminder_offsets":[]}')->>'status',
  'confirmed','nullable incomplete item is accepted');
select is((select count(*)::integer from public.reminders),0,'incomplete item has no reminders');

reset role;
insert into public.items(user_id,title,reminder_offsets)
  select '88888888-8888-4888-8888-888888888888','Quota fixture','{}' from generate_series(1,10);
set local role authenticated;
set local request.jwt.claim.sub='88888888-8888-4888-8888-888888888888';
select throws_ok($$select public.confirm_extraction('80000000-0000-4000-8000-000000000011',pg_temp.item_payload('80000000-0000-4000-8000-000000000021'))$$,
  'P0001','item quota exceeded','confirmation enforces existing Free item cap');
select is((select candidate_status from public.extractions),'needs_review','quota failure leaves candidate reviewable');
select is((select count(*)::integer from public.items),10,'quota failure rolls back item insert');
select is((select count(*)::integer from public.item_events),10,'quota failure rolls back event insert');
select is((select count(*)::integer from public.reminders),0,'quota failure rolls back reminder insert');
select is((select count(*)::integer from public.usage),0,'confirmation does not consume extraction quota again');

set local role anon;
set local request.jwt.claim.sub='';
select throws_ok($$select id from public.extractions$$,'42501',null,'anonymous inbox read denied');
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000011','{}')$$,'42501',null,'anonymous confirm denied');
select throws_ok($$select public.discard_extraction('60000000-0000-4000-8000-000000000012')$$,'42501',null,'anonymous discard denied');
set local role authenticated;
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000011','{}')$$,'42501','authentication required','missing Auth identity denied inside definer');
select throws_ok($$select public.discard_extraction('60000000-0000-4000-8000-000000000012')$$,'42501','authentication required','discard requires Auth identity inside definer');

reset role;
select is((select confirmed_item_id from public.extractions where id='60000000-0000-4000-8000-000000000011'),
  '60000000-0000-4000-8000-000000000021'::uuid,'confirmation UUID persisted atomically');
select lives_ok($$select public.complete_inbound('candidate-confirm')$$,'inbound recovery completes after confirmation');
select lives_ok($$select public.complete_inbound('candidate-discard')$$,'inbound recovery completes after discard');
select is((select candidate_status from public.extractions where provider_event_id='candidate-confirm'),'confirmed','inbound recovery cannot reopen confirmed candidate');
select is((select candidate_status from public.extractions where provider_event_id='candidate-discard'),'discarded','inbound recovery cannot reopen discarded candidate');
select throws_ok($$update public.extractions set candidate_status='needs_review',confirmed_item_id=null where provider_event_id='candidate-confirm'$$,
  'P0001','candidate decision is final','trusted direct update cannot reset confirmed decision');
select throws_ok($$update public.extractions set candidate_status='needs_review' where provider_event_id='candidate-discard'$$,
  'P0001','candidate decision is final','trusted direct update cannot reset discarded decision');
select throws_ok($$update public.extractions set candidate_status='confirmed',confirmed_item_id='70000000-0000-4000-8000-000000000021' where id='60000000-0000-4000-8000-000000000014'$$,
  'P0001','confirmation item unavailable','receipt transition rejects cross-owner item even for trusted writers');
select throws_ok($$insert into public.extractions(user_id,candidate,adapter,candidate_status,confirmed_item_id) values('66666666-6666-4666-8666-666666666666','{}','regex','confirmed','60000000-0000-4000-8000-000000000021')$$,
  'P0001','explicit confirmation required','ingestion cannot insert an already-confirmed candidate');

set local role authenticated;
set local request.jwt.claim.sub='66666666-6666-4666-8666-666666666666';
select lives_ok($$delete from public.items where id='60000000-0000-4000-8000-000000000021'$$,'ordinary item deletion remains possible');
select is(public.confirm_extraction('60000000-0000-4000-8000-000000000011',pg_temp.item_payload())->>'itemId',
  '60000000-0000-4000-8000-000000000021','retry after deletion returns original receipt');
select is((select count(*)::integer from public.items),0,'retry cannot resurrect a deleted item');
reset role;
update public.profiles set deleting=true where id='66666666-6666-4666-8666-666666666666';
set local role authenticated;
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000014',pg_temp.item_payload())$$,
  'P0001','account unavailable','deletion fence rejects new confirmation');
select throws_ok($$select public.confirm_extraction('60000000-0000-4000-8000-000000000011',null)$$,
  'P0001','account unavailable','deletion fence also rejects confirmed retry');
select throws_ok($$select public.discard_extraction('60000000-0000-4000-8000-000000000015')$$,
  'P0001','account unavailable','deletion fence rejects new discard');
select throws_ok($$select public.discard_extraction('60000000-0000-4000-8000-000000000012')$$,
  'P0001','account unavailable','deletion fence rejects discard retry');
select is((select candidate_status from public.extractions where id='60000000-0000-4000-8000-000000000015'),'needs_review','deletion denial leaves candidate unchanged');
reset role;
delete from auth.users where id='66666666-6666-4666-8666-666666666666';
select is((select count(*)::integer from public.extractions where user_id='66666666-6666-4666-8666-666666666666'),0,'account erasure purges decisions and receipts');
select * from finish();
rollback;
