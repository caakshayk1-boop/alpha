begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public,extensions;
set local storage.allow_delete_query = 'true';
select no_plan();

insert into auth.users(id,email) values
 ('11111111-1111-4111-8111-111111111111','rls-a@example.invalid'),
 ('22222222-2222-4222-8222-222222222222','rls-b@example.invalid');
insert into public.items(id,user_id,title,expires_at,anchor_day,status,renewal_cycle,reminder_offsets) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','A','2099-01-31',31,'active','monthly','{7,0}'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222','B','2099-01-31',31,'active','monthly','{7,0}');
insert into public.documents(id,user_id,item_id,object_path,mime_type,size_bytes) values
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','22222222-2222-4222-8222-222222222222','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222/private.txt','text/plain',12);
insert into storage.objects(bucket_id,name,owner) values
 ('documents','22222222-2222-4222-8222-222222222222/private.txt','22222222-2222-4222-8222-222222222222');

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
select is((select count(*)::integer from public.items),1,'A reads only A items');
select is((select count(*)::integer from public.items where title='B'),0,'A cannot read B');
with changed as (update public.items set title='Stolen' where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning id)
select is((select count(*)::integer from changed),0,'A cannot update B');
with removed as (delete from public.items where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning id)
select is((select count(*)::integer from removed),0,'A cannot delete B');
select is((select count(*)::integer from public.profiles),1,'profile isolation');
select is((select count(*)::integer from public.documents),0,'document metadata isolation');
select is((select count(*)::integer from public.item_events),1,'event isolation');
-- Nonempty preferences also generate +1/+7-day overdue follow-ups (negative offsets).
select is((select array_agg(offset_days order by offset_days) from public.reminders),array[-7,-1,0,7],'A sees exactly the configured and overdue reminder offsets');
select ok((select bool_and(user_id=auth.uid() and item_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') from public.reminders),'all reminders visible to A belong to A and A item');
select is((select count(*)::integer from public.reminders where user_id='22222222-2222-4222-8222-222222222222' or item_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),0,'A cannot read B reminders');
select results_eq(
  $$select expiry_date,offset_days,state,(scheduled_at at time zone 'UTC')::date from public.reminders order by offset_days$$,
  $$values ('2099-01-31'::date,-7,'pending'::text,'2099-02-07'::date),
           ('2099-01-31'::date,-1,'pending'::text,'2099-02-01'::date),
           ('2099-01-31'::date,0,'pending'::text,'2099-01-31'::date),
           ('2099-01-31'::date,7,'pending'::text,'2099-01-24'::date)$$,
  'initial A schedule uses the original expiry and correct calendar offsets');
select is((select count(*)::integer from storage.objects where bucket_id='documents'),0,'A cannot read B storage');
with changed as (update storage.objects set name='11111111-1111-4111-8111-111111111111/stolen.txt' where bucket_id='documents' returning id)
select is((select count(*)::integer from changed),0,'A cannot update B storage');
with removed as (delete from storage.objects where bucket_id='documents' returning id)
select is((select count(*)::integer from removed),0,'A cannot delete B storage');
select throws_ok($$insert into storage.objects(bucket_id,name) values('documents','11111111-1111-4111-8111-111111111111/rogue.txt')$$,'42501',null,'client storage upload forbidden');
select throws_ok($$update public.subscriptions set tier='plus' where user_id=auth.uid()$$,'42501',null,'client self upgrade forbidden');
select throws_ok($$insert into public.subscriptions(user_id,tier) values(auth.uid(),'plus')$$,'42501',null,'client entitlement insert forbidden');
select throws_ok($$update public.usage set count=0$$,'42501',null,'client quota reset forbidden');
select throws_ok($$update public.reminders set state='delivered'$$,'42501',null,'client cannot mark reminder sent');
select throws_ok($$insert into public.item_events(user_id,item_id,type) values(auth.uid(),'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','renewed')$$,'42501',null,'client cannot forge events');
select throws_ok($$insert into public.extractions(user_id,candidate) values(auth.uid(),'{}')$$,'42501',null,'client cannot forge extraction');
select throws_ok($$update public.profiles set deleting=false$$,'42501',null,'client cannot override deletion fence');
select throws_ok($$update public.items set user_id='22222222-2222-4222-8222-222222222222'$$,'42501',null,'client cannot transfer ownership');
select throws_ok($$select public.consume_quota(auth.uid(),'extraction')$$,'42501',null,'client cannot consume/refund server quota');
select throws_ok($$select public.claim_digest(120)$$,'42501',null,'client cannot claim delivery');
select throws_ok($$select public.renew_item('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$,'P0001','item not found','renew RPC isolates ownership');
select lives_ok($$update public.profiles set display_name='A name' where id=auth.uid()$$,'scoped profile operation succeeds');
select lives_ok($$select public.renew_item('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$,'renew RPC succeeds');
select is((select expires_at::text from public.items where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),'2099-02-28','month end clamp');
select lives_ok($$select public.renew_item('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$,'next renewal succeeds');
select is((select expires_at::text from public.items where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),'2099-03-31','original anchor restored');
select results_eq(
  $$select expiry_date,offset_days,(scheduled_at at time zone 'UTC')::date from public.reminders where state='pending' order by offset_days$$,
  $$values ('2099-03-31'::date,-7,'2099-04-07'::date),
           ('2099-03-31'::date,-1,'2099-04-01'::date),
           ('2099-03-31'::date,0,'2099-03-31'::date),
           ('2099-03-31'::date,7,'2099-03-24'::date)$$,
  'replacement has exactly four pending offsets scheduled against the new expiry');
select is((select count(*)::integer from public.reminders where state='pending' and expiry_date<>'2099-03-31'),0,'no old-expiry reminders remain pending');
select results_eq(
  $$select expiry_date,offset_days from public.reminders where state='superseded' order by expiry_date,offset_days$$,
  $$values ('2099-01-31'::date,-7),('2099-01-31'::date,-1),('2099-01-31'::date,0),('2099-01-31'::date,7),
           ('2099-02-28'::date,-7),('2099-02-28'::date,-1),('2099-02-28'::date,0),('2099-02-28'::date,7)$$,
  'both previous schedules are retained with every offset superseded');
select is((select count(*)::integer from public.reminders),12,'A sees only its current schedule and two superseded schedules');
select ok((select bool_and(user_id=auth.uid() and item_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') from public.reminders),'renewal preserves ownership of every visible reminder');
select is((select count(*)::integer from public.item_events where type='renewed'),2,'renew events appended transactionally');
select throws_ok($$select public.update_reminder_preferences('America/New_York',540,1320,480,false)$$,'P0001','timezone confirmation required','timezone change requires confirmation');

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select results_eq(
  $$select expiry_date,offset_days,state,(scheduled_at at time zone 'UTC')::date from public.reminders order by offset_days$$,
  $$values ('2099-01-31'::date,-7,'pending'::text,'2099-02-07'::date),
           ('2099-01-31'::date,-1,'pending'::text,'2099-02-01'::date),
           ('2099-01-31'::date,0,'pending'::text,'2099-01-31'::date),
           ('2099-01-31'::date,7,'pending'::text,'2099-01-24'::date)$$,
  'B sees its exact original pending schedule unchanged by A renewals');
select ok((select bool_and(user_id=auth.uid() and item_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') from public.reminders),'all reminders visible to B belong to B and B item');
select is((select count(*)::integer from public.reminders where user_id='11111111-1111-4111-8111-111111111111' or item_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),0,'B cannot read A pending or superseded reminders');
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

reset role;
select throws_ok($$insert into public.item_events(user_id,item_id,type) values('11111111-1111-4111-8111-111111111111','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','updated')$$,'23503',null,'cross user event FK forbidden even for service');
select throws_ok($$insert into public.documents(user_id,item_id,object_path,mime_type,size_bytes) values('11111111-1111-4111-8111-111111111111','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','11111111-1111-4111-8111-111111111111/bad.txt','text/plain',1)$$,'23503',null,'cross user document item FK forbidden');
select throws_ok($$insert into public.extractions(user_id,document_id,candidate,adapter) values('11111111-1111-4111-8111-111111111111','cccccccc-cccc-4ccc-8ccc-cccccccccccc','{}','regex')$$,'23503',null,'cross user extraction document FK forbidden');
select throws_ok($$insert into public.reminders(user_id,item_id,expiry_date,offset_days,scheduled_at) values('11111111-1111-4111-8111-111111111111','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','2099-01-31',99,now())$$,'23503',null,'cross user reminder FK forbidden');
select is(public.advance_date('2028-01-31',1,31)::text,'2028-02-29','leap year clamp');
select is(public.resolve_wall_time('2027-03-14 02:30','America/New_York'),'2027-03-14 07:00+00'::timestamptz,'DST gap advances to first valid minute');
select is(public.resolve_wall_time('2027-11-07 01:30','America/New_York'),'2027-11-07 05:30+00'::timestamptz,'DST overlap chooses earlier occurrence');
select is(public.resolve_wall_time('2011-12-30 09:00','Pacific/Apia'),'2011-12-30 10:00+00'::timestamptz,'skipped date advances to first valid wall minute');

select public.consume_quota('11111111-1111-4111-8111-111111111111','extraction') from generate_series(1,15);
select throws_ok($$select public.consume_quota('11111111-1111-4111-8111-111111111111','extraction')$$,'P0001','quota exceeded','sixteenth free extraction rejected');
select is((select count from public.usage where user_id='11111111-1111-4111-8111-111111111111'),15,'failed quota reservation not incremented');

set local role anon;
select throws_ok($$select * from public.items$$,'42501',null,'anonymous table access forbidden');
select throws_ok($$select public.renew_item('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$,'42501',null,'anonymous renewal forbidden');
reset role;
select * from finish();
rollback;
