begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public,extensions;
select no_plan();

insert into auth.users(id,email) values
 ('77777777-7777-4777-8777-777777777777','invite-owner@example.invalid'),
 ('88888888-8888-4888-8888-888888888888','invite-target@example.invalid'),
 ('99999999-9999-4999-8999-999999999999','invite-outsider@example.invalid');
insert into public.households(id,name,owner_id)
 values('dddddddd-dddd-4ddd-8ddd-dddddddddddd','Invitation home','77777777-7777-4777-8777-777777777777');
insert into public.household_members(household_id,user_id,role,status)
 values('dddddddd-dddd-4ddd-8ddd-dddddddddddd','77777777-7777-4777-8777-777777777777','owner','active');

set local role authenticated;
set local request.jwt.claim.sub = '77777777-7777-4777-8777-777777777777';
create temporary table issued_invitation as
  select public.invite_household_member('dddddddd-dddd-4ddd-8ddd-dddddddddddd','88888888-8888-4888-8888-888888888888','adult') as payload;
select ok(length((select payload->>'token' from issued_invitation))=43,'invitation returns a 32-byte base64url token once');
select ok((select payload->>'token' from issued_invitation) !~ '[+/=]','invitation token uses URL-safe encoding');
select is((select length(token_hash) from public.household_invitations where id=(select (payload->>'invitationId')::uuid from issued_invitation)),64,'only the token hash is persisted');
select is((select token_hash from public.household_invitations where id=(select (payload->>'invitationId')::uuid from issued_invitation)),encode(digest((select payload->>'token' from issued_invitation),'sha256'),'hex'),'persisted token is a SHA-256 digest');
select is((select status from public.household_members where household_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and user_id='88888888-8888-4888-8888-888888888888'),'invited','owner invitation creates pending membership');
select is((select count(*)::integer from public.households),'1','owner retains household access');

set local request.jwt.claim.sub = '99999999-9999-4999-8999-999999999999';
select is((select count(*)::integer from public.households),'0','outsider cannot read invitation household');
select is((select count(*)::integer from public.household_invitations),'0','outsider cannot read invitation metadata');
select throws_ok(format('select public.accept_household_invitation(%L,%L)',(select payload->>'token' from issued_invitation),'ACCEPT_HOUSEHOLD_INVITATION'),'42501','invitation unavailable','token is bound to its target account');

set local request.jwt.claim.sub = '77777777-7777-4777-8777-777777777777';
create temporary table rotated_invitation as
  select public.rotate_household_invitation((select (payload->>'invitationId')::uuid from issued_invitation)) as payload;
select isnt((select payload->>'token' from rotated_invitation),(select payload->>'token' from issued_invitation),'rotation invalidates the prior plaintext token');
select is((select (payload->>'tokenVersion')::integer from rotated_invitation),2,'rotation increments token version');
select is((select action from public.permission_events where action='member.invitation_rotated' and target_id='88888888-8888-4888-8888-888888888888' order by occurred_at desc limit 1),'member.invitation_rotated','rotation is audited');

set local request.jwt.claim.sub = '88888888-8888-4888-8888-888888888888';
select throws_ok(format('select public.accept_household_invitation(%L,%L)',(select payload->>'token' from issued_invitation),'ACCEPT_HOUSEHOLD_INVITATION'),'42501','invitation unavailable','rotated token cannot be replayed');
select throws_ok(format('select public.accept_household_invitation(%L,%L)',(select payload->>'token' from rotated_invitation),'WRONG_CONFIRMATION'),'42501','confirmation required','acceptance requires explicit confirmation');
select lives_ok(format('select public.accept_household_invitation(%L,%L)',(select payload->>'token' from rotated_invitation),'ACCEPT_HOUSEHOLD_INVITATION'),'target accepts only with the current token and confirmation');
select is((select status from public.household_members where household_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and user_id='88888888-8888-4888-8888-888888888888'),'active','acceptance activates the target membership');
select is((select count(*)::integer from public.household_invitations),'0','invitee cannot read accepted invitation metadata');
select throws_ok(format('select public.accept_household_invitation(%L,%L)',(select payload->>'token' from rotated_invitation),'ACCEPT_HOUSEHOLD_INVITATION'),'42501','invitation unavailable','accepted token cannot be replayed');

set local request.jwt.claim.sub = '77777777-7777-4777-8777-777777777777';
select is((select status from public.household_invitations where id=(select (payload->>'invitationId')::uuid from issued_invitation)),'accepted','accepted invitation is single-use');
select is((select action from public.permission_events where action='member.joined' and target_id='88888888-8888-4888-8888-888888888888' order by occurred_at desc limit 1),'member.joined','acceptance writes a join audit event');
select throws_ok($$select public.revoke_household_member('dddddddd-dddd-4ddd-8ddd-dddddddddddd','88888888-8888-4888-8888-888888888888','NO','security review')$$,'42501','confirmation required','revocation requires explicit confirmation');
select lives_ok($$select public.revoke_household_member('dddddddd-dddd-4ddd-8ddd-dddddddddddd','88888888-8888-4888-8888-888888888888','REVOKE_HOUSEHOLD_MEMBER','security review')$$,'owner can explicitly revoke an active member');
select is((select status from public.household_members where household_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and user_id='88888888-8888-4888-8888-888888888888'),'revoked','revocation closes membership');
select is((select metadata->>'reason' from public.permission_events where action='member.revoked' and target_id='88888888-8888-4888-8888-888888888888' order by occurred_at desc limit 1),'security review','revocation reason is audited without invitation content');
select throws_ok(format('select public.rotate_household_invitation(%L)',(select (payload->>'invitationId')::uuid from issued_invitation)),'42501','invitation unavailable','revoked invitation cannot rotate');

set local request.jwt.claim.sub = '88888888-8888-4888-8888-888888888888';
select is((select count(*)::integer from public.households),'0','revoked member loses household metadata');
select throws_ok($$update public.household_invitations set status='pending'$$,'42501',null,'client cannot reactivate invitations directly');

reset role;
select * from finish();
rollback;
