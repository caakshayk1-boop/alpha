begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();

insert into auth.users(id,email) values('44444444-4444-4444-8444-444444444444','inbound@example.invalid');

create temp table initial_route as
  select public.create_inbound_route('44444444-4444-4444-8444-444444444444') as route;
select is(length((select route->>'token' from initial_route)),43,'server creates a 32-byte base64url route token');
select is((select (route->>'token') ~ '^[A-Za-z0-9_-]{43}$' from initial_route),true,'route token contains no provider-significant characters');
select throws_ok($$select public.create_inbound_route('44444444-4444-4444-8444-444444444444')$$,'P0001','route already exists','duplicate route creation is refused');
-- The first token is retained so all token tests use only server-returned material.
create temp table route_fixture as
  select public.rotate_inbound_route('44444444-4444-4444-8444-444444444444') as route;
select isnt((select route->>'token' from route_fixture),null,'rotation returns a replacement token');
select is((select count(*)::integer from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),1,'only one active route exists');
select is((select count(*)::integer from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and not active),1,'rotation revokes the previous route');
select isnt((select route->>'version' from route_fixture), '1','rotation advances the token version');
select throws_ok(format(
  'select public.reserve_inbound(%L,%L,%L)',
  'stale-event',
  encode(extensions.digest((select route->>'token' from initial_route),'sha256'),'hex'),
  encode(extensions.digest('private inbound text','sha256'),'hex')
),'P0001','route unavailable','rotated token cannot reserve inbound work');

create temp table reservation_fixture as
  select public.reserve_inbound(
    'event-1',
    (select token_hash from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),
    encode(extensions.digest('private inbound text','sha256'),'hex')
  ) as reservation;
select is((select reservation->>'status' from reservation_fixture),'processing','first delivery is processing');
select is((select (reservation->>'shouldProcess')::boolean from reservation_fixture),true,'first delivery is eligible for extraction');
select is((select count(*)::integer from public.usage where user_id='44444444-4444-4444-8444-444444444444' and kind='inbound'),1,'reservation consumes one inbound quota');

select is((public.reserve_inbound(
  'event-1',
  (select token_hash from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),
  encode(extensions.digest('private inbound text','sha256'),'hex')
))->>'status','processing','active duplicate is explicitly in progress');
select is((select count(*)::integer from public.usage where user_id='44444444-4444-4444-8444-444444444444' and kind='inbound'),1,'duplicate does not reserve quota again');
select throws_ok(format(
  'select public.reserve_inbound(%L,%L,%L)',
  'event-1',
  (select token_hash from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),
  encode(extensions.digest('tampered inbound text','sha256'),'hex')
),'P0001','inbound event mismatch','replayed event cannot change its normalized payload');

insert into public.extractions(user_id,provider_event_id,candidate,adapter,candidate_status,requires_confirmation)
values('44444444-4444-4444-8444-444444444444','event-1','{"title":"Policy","expiresAt":null,"dateOptions":[],"requiresConfirmation":true}'::jsonb,'regex','failed',true);
select is((public.complete_inbound('event-1')->>'status'),'candidate_created','completion creates an explicit candidate state');
select is((select candidate_status from public.extractions where provider_event_id='event-1'),'needs_review','completion restores confirmation review state');
select is((select requires_confirmation from public.extractions where provider_event_id='event-1'),true,'candidate cannot bypass confirmation');
select is((public.reserve_inbound(
  'event-1',
  (select token_hash from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),
  encode(extensions.digest('private inbound text','sha256'),'hex')
))->>'status','candidate_created','completed duplicate is not reprocessed');

create temp table recovery_fixture as
  select public.reserve_inbound(
    'event-2',
    (select token_hash from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),
    encode(extensions.digest('recoverable text','sha256'),'hex')
  ) as reservation;
update public.inbound_receipts set lease_until=now()-interval '1 second' where provider_event_id='event-2';
select is((public.reserve_inbound(
  'event-2',
  (select token_hash from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),
  encode(extensions.digest('recoverable text','sha256'),'hex')
))->>'recovered','true','expired reservation is recovered within the bound');
update public.inbound_receipts set lease_until=now()-interval '1 second' where provider_event_id='event-2';
select public.reserve_inbound('event-2',(select token_hash from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),encode(extensions.digest('recoverable text','sha256'),'hex'));
update public.inbound_receipts set lease_until=now()-interval '1 second' where provider_event_id='event-2';
select public.reserve_inbound('event-2',(select token_hash from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),encode(extensions.digest('recoverable text','sha256'),'hex'));
update public.inbound_receipts set lease_until=now()-interval '1 second' where provider_event_id='event-2';
select is((public.reserve_inbound('event-2',(select token_hash from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),encode(extensions.digest('recoverable text','sha256'),'hex'))->>'status'),'recovery_required','attempt bound stops silent reprocessing');
select is((select attempt_count from public.inbound_receipts where provider_event_id='event-2'),3,'recovery attempts are bounded');

select public.revoke_inbound_route('44444444-4444-4444-8444-444444444444');
select is((select count(*)::integer from public.inbound_routes where user_id='44444444-4444-4444-8444-444444444444' and active),0,'revocation disables the route');

select * from finish();
rollback;
