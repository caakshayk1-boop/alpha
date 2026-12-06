begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public,extensions;
select no_plan();

insert into auth.users(id,email) values
 ('11111111-1111-4111-8111-111111111111','house-owner@example.invalid'),
 ('22222222-2222-4222-8222-222222222222','house-adult@example.invalid'),
 ('33333333-3333-4333-8333-333333333333','house-contributor@example.invalid'),
 ('44444444-4444-4444-8444-444444444444','house-outsider@example.invalid'),
 ('55555555-5555-4555-8555-555555555555','house-child@example.invalid'),
 ('66666666-6666-4666-8666-666666666666','house-invited@example.invalid');
insert into public.households(id,name,owner_id) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Home A','11111111-1111-4111-8111-111111111111'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Home B','44444444-4444-4444-8444-444444444444');
insert into public.household_members(household_id,user_id,role,status) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','owner','active'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','22222222-2222-4222-8222-222222222222','adult','active'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','33333333-3333-4333-8333-333333333333','contributor','active'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','55555555-5555-4555-8555-555555555555','child','active'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','66666666-6666-4666-8666-666666666666','adult','invited'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','44444444-4444-4444-8444-444444444444','owner','active'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222','adult','active');
insert into public.spaces(id,household_id,name) values
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Other home');
insert into public.items(id,user_id,title,reminder_offsets) values
 ('10000000-0000-4000-8000-000000000001','22222222-2222-4222-8222-222222222222','Legacy personal','{}'),
 ('10000000-0000-4000-8000-000000000002','22222222-2222-4222-8222-222222222222','Adult private','{}'),
 ('10000000-0000-4000-8000-000000000003','22222222-2222-4222-8222-222222222222','Selected','{}'),
 ('10000000-0000-4000-8000-000000000004','22222222-2222-4222-8222-222222222222','Whole home','{}'),
 ('10000000-0000-4000-8000-000000000005','33333333-3333-4333-8333-333333333333','Contributor personal','{}'),
 ('10000000-0000-4000-8000-000000000006','55555555-5555-4555-8555-555555555555','Child personal','{}');
update public.items set amount_minor=12345,currency='USD',reference_number='ADULT-PRIVATE-REF',notes='Adult financial notes'
  where id='10000000-0000-4000-8000-000000000004';
insert into public.documents(user_id,item_id,object_path,mime_type,size_bytes) values
 ('22222222-2222-4222-8222-222222222222','10000000-0000-4000-8000-000000000004','22222222-2222-4222-8222-222222222222/house-private.txt','text/plain',1);

set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select lives_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000002','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','private')$$,'adult opts own item into private companion');
select lives_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000003','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','selected',array['33333333-3333-4333-8333-333333333333']::uuid[])$$,'adult explicitly shares selected item');
select lives_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000004','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','household')$$,'adult explicitly shares household item');
select throws_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000003','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','selected',array['44444444-4444-4444-8444-444444444444']::uuid[])$$,'23514',null,'cross-household recipient rejected');
select throws_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000003','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','selected',array['66666666-6666-4666-8666-666666666666']::uuid[])$$,'23514',null,'invited recipient rejected');
select throws_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000003','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','selected','{}')$$,'23514',null,'selected requires recipients');
select throws_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000003','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','selected',array['33333333-3333-4333-8333-333333333333','33333333-3333-4333-8333-333333333333']::uuid[])$$,'23514',null,'duplicate recipients rejected');
select throws_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000003','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','household','{}','cccccccc-cccc-4ccc-8ccc-cccccccccccc')$$,'23503',null,'cross-household space rejected');
select throws_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000003','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','household')$$,'23514','immutable access identity','cannot move an access record across households');
select throws_ok($$select public.rename_household('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Hijacked')$$,'42501',null,'adult cannot change settings');
select lives_ok($$select public.assign_household_item('10000000-0000-4000-8000-000000000003','33333333-3333-4333-8333-333333333333')$$,'adult assigns to visible selected member');
select throws_ok($$select public.assign_household_item('10000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111')$$,'23514',null,'assignment cannot expose a private adult item to owner');
select throws_ok($$select public.assign_household_item('10000000-0000-4000-8000-000000000004','44444444-4444-4444-8444-444444444444')$$,'23514',null,'cross-household assignment rejected');

set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
select is((select count(*)::integer from public.items),1,'household owner sees only explicitly household-visible adult item');
select is((select count(*)::integer from public.items where id in ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003')),0,'legacy, private and unselected items hidden from owner');
select is((select count(*)::integer from public.responsibility_access),1,'access metadata does not leak private adult items');
select is((select count(*)::integer from public.permission_events where target_id='10000000-0000-4000-8000-000000000002'),0,'private visibility audit hidden from household owner');
select is((select count(*)::integer from public.documents),0,'shared item does not expose personal document metadata');
select is((select count(*)::integer from public.item_events),0,'shared item does not expose personal event history');
with changed as (update public.items set title='Stolen' where id='10000000-0000-4000-8000-000000000004' returning id)
select is((select count(*)::integer from changed),0,'household visibility is read-only');
select throws_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000002','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','household')$$,'42501',null,'owner cannot change another adult privacy');
select throws_ok($$select public.assign_household_item('10000000-0000-4000-8000-000000000002',null)$$,'42501',null,'owner cannot assign invisible adult item');
select throws_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',auth.uid(),'adult','active')$$,'23514',null,'owner cannot demote/revoke self');
select throws_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','33333333-3333-4333-8333-333333333333','owner','active')$$,'23514',null,'owner cannot create second owner');
select throws_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','44444444-4444-4444-8444-444444444444','adult','active')$$,'42501','invitation acceptance unavailable','owner cannot activate missing membership');
select lives_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','44444444-4444-4444-8444-444444444444','adult','invited')$$,'owner can create pending invitation');
select throws_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','44444444-4444-4444-8444-444444444444','adult','active')$$,'42501','invitation acceptance unavailable','owner cannot accept new invitation on behalf of target');
select throws_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','66666666-6666-4666-8666-666666666666','adult','active')$$,'42501','invitation acceptance unavailable','owner cannot activate existing invited member');
select is((select status from public.household_members where household_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and user_id='66666666-6666-4666-8666-666666666666'),'invited','failed activation leaves invitation pending');
select is((select count(*)::integer from public.permission_events where action='member.joined' and target_id in ('44444444-4444-4444-8444-444444444444','66666666-6666-4666-8666-666666666666')),0,'failed activation emits no join audit');
select lives_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','22222222-2222-4222-8222-222222222222','contributor','active')$$,'owner explicitly changes already-active adult role');
select lives_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','22222222-2222-4222-8222-222222222222','adult','active')$$,'owner explicitly restores already-active role');
select is((select count(*)::integer from public.permission_events where action='member.role_changed' and target_id='22222222-2222-4222-8222-222222222222'),2,'active role changes have explicit audit evidence');
select lives_ok($$select public.rename_household('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Renamed')$$,'active owner controls settings');
select lives_ok($$select public.create_household_space('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Kitchen')$$,'active owner creates space');
select lives_ok($$select public.create_household('New household')$$,'create RPC creates owner and household atomically');

set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select is((select count(*)::integer from public.items),3,'selected contributor sees selected, household and own personal items');
select throws_ok($$update public.household_members set role='owner' where user_id=auth.uid()$$,'42501',null,'direct role self-promotion denied');
select throws_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',auth.uid(),'adult','active')$$,'42501',null,'contributor cannot alter membership via RPC');
select throws_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000005','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','household')$$,'42501',null,'contributor cannot change even own access policy');
select throws_ok($$select public.assign_household_item('10000000-0000-4000-8000-000000000003',null)$$,'42501',null,'contributor cannot alter assignment');
select throws_ok($$update public.responsibility_access set visibility='household',selected_member_ids='{}'$$,'42501',null,'direct access mutation denied');
select throws_ok($$insert into public.permission_events(household_id,actor_id,target_id,action) values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',auth.uid(),auth.uid(),'member.joined')$$,'42501',null,'audit forgery denied');
select throws_ok($$select public.require_household_owner('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$,'42501',null,'internal definer not callable');
reset role;
set local role service_role;
update public.responsibility_access set selected_member_ids=array_append(selected_member_ids,'55555555-5555-4555-8555-555555555555'::uuid)
  where item_id='10000000-0000-4000-8000-000000000003';
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '55555555-5555-4555-8555-555555555555';
select is((select count(*)::integer from public.items),1,'child retains own personal item only');
select is((select count(*)::integer from public.items where id='10000000-0000-4000-8000-000000000004'),0,'child cannot SELECT household-shared adult financial/reference/notes row');
select is((select count(*)::integer from public.items where amount_minor=12345 or reference_number='ADULT-PRIVATE-REF' or notes='Adult financial notes'),0,'child cannot probe sensitive shared fields through predicates');
select is(public.can_read_household_item('10000000-0000-4000-8000-000000000004'),false,'child shared visibility helper fails closed');
select is((select count(*)::integer from public.items where id='10000000-0000-4000-8000-000000000003'),0,'explicit selected grant cannot expose adult row to child');
select is((select count(*)::integer from public.responsibility_access),0,'child cannot read shared access metadata');
select is((select count(*)::integer from public.permission_events where target_id='10000000-0000-4000-8000-000000000004'),0,'child cannot read shared item audit');
select throws_ok($$select public.assign_household_item('10000000-0000-4000-8000-000000000004',auth.uid())$$,'42501',null,'child cannot assign');
reset role;
set local role service_role;
update public.responsibility_access set selected_member_ids=array_remove(selected_member_ids,'55555555-5555-4555-8555-555555555555'::uuid)
  where item_id='10000000-0000-4000-8000-000000000003';
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '66666666-6666-4666-8666-666666666666';
select is((select count(*)::integer from public.items),0,'invited membership grants no items');
select is((select count(*)::integer from public.households),0,'invited membership grants no household metadata');
set local request.jwt.claim.sub = '44444444-4444-4444-8444-444444444444';
select is((select count(*)::integer from public.items),0,'other-household owner sees no items');
select throws_ok($$select public.rename_household('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Other owner')$$,'42501',null,'other-household owner cannot change policy');

set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
select lives_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','33333333-3333-4333-8333-333333333333','contributor','revoked')$$,'owner revokes selected member');
set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select is((select count(*)::integer from public.items),1,'revoked member retains own legacy item only');
select is((select count(*)::integer from public.household_members),0,'revoked member cannot read membership roster');
select throws_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',auth.uid(),'adult','active')$$,'42501',null,'revoked member cannot reactivate self');
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
select throws_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','33333333-3333-4333-8333-333333333333','contributor','active')$$,'42501','invitation acceptance unavailable','owner cannot reactivate revoked member');
select is((select status from public.household_members where household_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and user_id='33333333-3333-4333-8333-333333333333'),'revoked','failed owner reactivation preserves revocation');
reset role;
-- Fixture only: no client invitation-acceptance transport is shipped.
set local role service_role;
update public.household_members set status='active' where household_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and user_id='33333333-3333-4333-8333-333333333333';
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select is((select count(*)::integer from public.items),2,'reactivation does not resurrect selected grant');
set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select is((select visibility from public.responsibility_access where item_id='10000000-0000-4000-8000-000000000003'),'private','last recipient revocation makes item private');
select ok((select assignee_id is null from public.responsibility_access where item_id='10000000-0000-4000-8000-000000000003'),'revocation clears assignment');
select throws_ok($$select public.assign_household_item('10000000-0000-4000-8000-000000000004','55555555-5555-4555-8555-555555555555')$$,'23514',null,'child cannot be assigned shared sensitive row without guardian field policy');
select lives_ok($$select public.assign_household_item('10000000-0000-4000-8000-000000000004','33333333-3333-4333-8333-333333333333')$$,'assign fixture-reactivated visible contributor');
reset role;
select lives_ok($$delete from auth.users where id='33333333-3333-4333-8333-333333333333'$$,'assigned member account erasure is not blocked by membership FK');
select ok((select assignee_id is null from public.responsibility_access where item_id='10000000-0000-4000-8000-000000000004'),'account erasure clears assignment');
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
select lives_ok($$select public.set_household_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','22222222-2222-4222-8222-222222222222','adult','revoked')$$,'owner revokes item author');
select is((select count(*)::integer from public.items),0,'revoked author no longer exposes household item');
set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select is((select count(*)::integer from public.items),4,'revoked author retains personal ownership');
select throws_ok($$select public.set_item_access('10000000-0000-4000-8000-000000000004','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','household')$$,'42501',null,'revoked author cannot restore sharing');

reset role;
select throws_ok($$insert into public.responsibility_access(item_id,item_owner_id,household_id,visibility,selected_member_ids) values('10000000-0000-4000-8000-000000000001','22222222-2222-4222-8222-222222222222','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','selected',array['33333333-3333-4333-8333-333333333333']::uuid[])$$,'23514',null,'recipient constraint applies even to privileged writes');
select throws_ok($$insert into public.responsibility_access(item_id,item_owner_id,household_id) values('10000000-0000-4000-8000-000000000001','44444444-4444-4444-8444-444444444444','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$,'23503',null,'item ownership FK applies to privileged writes');
set constraints household_active_owner immediate;
select throws_ok($$update public.household_members set status='revoked' where household_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and role='owner'$$,'23503',null,'database rejects loss of active owner');
select throws_ok($$insert into public.household_members(household_id,user_id,role,status) values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','44444444-4444-4444-8444-444444444444','owner','active')$$,'23505',null,'database rejects second owner');
select lives_ok($$delete from auth.users where id='11111111-1111-4111-8111-111111111111'$$,'owner account erasure cascades household without owner FK dead end');
select is((select count(*)::integer from public.households where owner_id='11111111-1111-4111-8111-111111111111'),0,'erased owner households removed');
select is((select count(*)::integer from public.items where user_id='22222222-2222-4222-8222-222222222222'),4,'owner erasure preserves other adult personal items');
set local role anon;
select throws_ok($$select * from public.households$$,'42501',null,'anonymous household read denied');
select throws_ok($$select public.create_household('Anon')$$,'42501',null,'anonymous household creation denied');
reset role;
select * from finish();
rollback;
