begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
insert into auth.users(id,email) values('33333333-3333-4333-8333-333333333333','outbox@example.invalid');
insert into public.items(id,user_id,title,expires_at,anchor_day,status,reminder_offsets) values
('dddddddd-dddd-4ddd-8ddd-dddddddddddd','33333333-3333-4333-8333-333333333333','Due','2000-01-01',1,'active','{0}');
select is((select count(*)::integer from public.reminders),0,'historical offsets are not replayed on creation');
-- A previously scheduled reminder that became due, not a newly generated historical offset.
insert into public.reminders(user_id,item_id,expiry_date,offset_days,scheduled_at) values
('33333333-3333-4333-8333-333333333333','dddddddd-dddd-4ddd-8ddd-dddddddddddd','2000-01-01',0,now()-interval '1 minute');
create temp table claimed as select public.claim_digest(30) as payload;
select is((select payload->>'userId' from claimed),'33333333-3333-4333-8333-333333333333','due digest claimed');
select is(public.claim_digest(30),null::jsonb,'leased digest cannot be claimed twice');
update public.digest_outbox set lease_until=now()-interval '1 second';
create temp table reclaimed as select public.claim_digest(30) as payload;
select isnt((select payload->>'leaseToken' from claimed),(select payload->>'leaseToken' from reclaimed),'expired pre-send lease rotates');
select throws_ok(format('select public.begin_digest(%L,%L)',(select payload->>'id' from claimed),(select payload->>'leaseToken' from claimed)),'P0001','lease unavailable','stale lease cannot send');
select lives_ok(format('select public.begin_digest(%L,%L)',(select payload->>'id' from reclaimed),(select payload->>'leaseToken' from reclaimed)),'active lease may begin once');
select throws_ok(format('select public.begin_digest(%L,%L)',(select payload->>'id' from reclaimed),(select payload->>'leaseToken' from reclaimed)),'P0001','lease unavailable','cannot begin provider attempt twice');
update public.digest_outbox set lease_until=now()-interval '1 second';
select is(public.claim_digest(30),null::jsonb,'expired sending attempt never resent');
select is((select state from public.digest_outbox),'ambiguous','lost provider receipt marked ambiguous');
select is((select provider_attempts from public.digest_outbox),1,'one logical provider attempt');
select is((select state from public.reminders),'ambiguous','reminder ambiguity retained');
select is((select count(*)::integer from public.digest_outbox),1,'one digest per user local day');

insert into public.items(id,user_id,title,status) values('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','33333333-3333-4333-8333-333333333333','Unknown','incomplete');
set local role authenticated;
set local request.jwt.claim.sub='33333333-3333-4333-8333-333333333333';
select throws_ok($$select public.renew_item('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')$$,'P0001','date required','incomplete dates never guessed');
select throws_ok($$select public.renew_item('dddddddd-dddd-4ddd-8ddd-dddddddddddd')$$,'P0001','future replacement date required','one-off never invents replacement');
select lives_ok($$select public.renew_item('dddddddd-dddd-4ddd-8ddd-dddddddddddd','2099-06-15')$$,'one-off explicit replacement succeeds');
select is((select expires_at::text from public.items where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'2099-06-15','replacement persisted');
select lives_ok($$select public.renew_item('dddddddd-dddd-4ddd-8ddd-dddddddddddd',null,true)$$,'explicit close succeeds');
select is((select status from public.items where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'dismissed','closure persisted');
reset role;
select * from finish();
rollback;
