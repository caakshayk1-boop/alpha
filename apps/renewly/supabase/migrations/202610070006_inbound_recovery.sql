-- Inbound routes are server-owned. Plain route tokens are returned only by
-- these service-role functions; only their SHA-256 hashes are persisted.
alter table public.inbound_routes
  add column revoked_at timestamptz;

create unique index inbound_routes_one_active_user
  on public.inbound_routes(user_id) where active;

alter table public.extractions
  add column provider_event_id text unique,
  add column candidate_status text not null default 'needs_review'
    check (candidate_status in ('needs_review','confirmed','discarded','failed'));

alter table public.inbound_receipts
  add column id uuid not null default gen_random_uuid() unique,
  add column route_version integer not null default 1 check (route_version > 0),
  add column payload_hash text check (payload_hash is null or payload_hash ~ '^[0-9a-f]{64}$'),
  add column status text not null default 'processing'
    check (status in ('processing','candidate_created','recovery_required','failed')),
  add column attempt_count integer not null default 1 check (attempt_count between 1 and 3),
  add column lease_until timestamptz,
  add column extraction_id uuid references public.extractions(id) on delete set null,
  add column error_code text check (error_code is null or length(error_code) between 1 and 120);

create index inbound_receipts_recovery
  on public.inbound_receipts(status, lease_until)
  where status in ('processing','recovery_required');

create or replace function public.create_inbound_route(p_user uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.profiles; token text; route public.inbound_routes;
begin
  select * into p from public.profiles where id=p_user and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  if exists(select 1 from public.inbound_routes where user_id=p_user and active) then
    raise exception 'route already exists';
  end if;
  token := rtrim(translate(encode(extensions.gen_random_bytes(32),'base64'),'+/','-_'),'=');
  insert into public.inbound_routes(user_id,token_hash,version,active)
    values(p_user,encode(extensions.digest(token,'sha256'),'hex'),
      coalesce((select max(version)+1 from public.inbound_routes where user_id=p_user),1),true)
    returning * into route;
  return jsonb_build_object('routeId',route.id,'token',token,'version',route.version);
end $$;

create or replace function public.rotate_inbound_route(p_user uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.profiles; token text; route public.inbound_routes;
begin
  select * into p from public.profiles where id=p_user and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  update public.inbound_routes set active=false,revoked_at=now()
    where user_id=p_user and active;
  token := rtrim(translate(encode(extensions.gen_random_bytes(32),'base64'),'+/','-_'),'=');
  insert into public.inbound_routes(user_id,token_hash,version,active)
    values(p_user,encode(extensions.digest(token,'sha256'),'hex'),
      coalesce((select max(version)+1 from public.inbound_routes where user_id=p_user),1),true)
    returning * into route;
  return jsonb_build_object('routeId',route.id,'token',token,'version',route.version);
end $$;

create or replace function public.revoke_inbound_route(p_user uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.profiles where id=p_user and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  update public.inbound_routes set active=false,revoked_at=now()
    where user_id=p_user and active;
end $$;

-- The two-argument form is retained for old trusted callers. New callers use
-- the payload-bound JSON contract below so recovery cannot accept changed text.
create or replace function public.reserve_inbound(p_event text,p_token_hash text) returns uuid
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  result := public.reserve_inbound(p_event,p_token_hash,null);
  if (result->>'duplicate')::boolean then return null; end if;
  return (result->>'userId')::uuid;
end $$;

create or replace function public.reserve_inbound(p_event text,p_token_hash text,p_payload_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; route_version integer; r public.inbound_receipts; inserted boolean := false; recovered boolean := false;
begin
  if p_event is null or length(p_event) not between 1 and 200 or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid inbound reservation';
  end if;
  if p_payload_hash is not null and p_payload_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid inbound payload'; end if;
  select user_id,version into u,route_version from public.inbound_routes where token_hash=p_token_hash and active;
  if u is null then raise exception 'route unavailable'; end if;

  insert into public.inbound_receipts(provider_event_id,user_id,route_version,payload_hash,status,attempt_count,lease_until)
    values(p_event,u,route_version,p_payload_hash,'processing',1,now()+interval '2 minutes')
    on conflict(provider_event_id) do nothing
    returning * into r;
  inserted := found;
  if inserted then
    perform public.consume_quota(u,'inbound');
    return jsonb_build_object('userId',u,'receiptId',r.id,'status','processing','shouldProcess',true,'recovered',false,'attempts',1);
  end if;

  select * into r from public.inbound_receipts where provider_event_id=p_event for update;
  if not found or r.user_id<>u or (p_payload_hash is not null and r.payload_hash is not null and r.payload_hash<>p_payload_hash) then
    raise exception 'inbound event mismatch';
  end if;
  if r.status='candidate_created' then
    return jsonb_build_object('userId',r.user_id,'receiptId',r.id,'status',r.status,'shouldProcess',false,'duplicate',true,'attempts',r.attempt_count);
  end if;
  if r.attempt_count>=3 then
    update public.inbound_receipts set status='recovery_required',lease_until=null,error_code='recovery_bound_reached'
      where provider_event_id=p_event;
    return jsonb_build_object('userId',r.user_id,'receiptId',r.id,'status','recovery_required','shouldProcess',false,'duplicate',true,'attempts',r.attempt_count);
  end if;
  if r.status='processing' and r.lease_until is not null and r.lease_until>now() then
    return jsonb_build_object('userId',r.user_id,'receiptId',r.id,'status','processing','shouldProcess',false,'duplicate',true,'attempts',r.attempt_count);
  end if;
  recovered := true;
  update public.inbound_receipts set status='processing',attempt_count=attempt_count+1,lease_until=now()+interval '2 minutes',error_code=null
    where provider_event_id=p_event returning * into r;
  return jsonb_build_object('userId',r.user_id,'receiptId',r.id,'status','processing','shouldProcess',true,'recovered',recovered,'attempts',r.attempt_count);
end $$;

create or replace function public.complete_inbound(p_event text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.inbound_receipts; e public.extractions;
begin
  select * into r from public.inbound_receipts where provider_event_id=p_event for update;
  if not found then raise exception 'inbound receipt unavailable'; end if;
  if r.status='candidate_created' then
    return jsonb_build_object('status',r.status,'candidateId',r.extraction_id,'requiresConfirmation',true);
  end if;
  select * into e from public.extractions where provider_event_id=p_event and user_id=r.user_id;
  if not found then raise exception 'candidate unavailable'; end if;
  update public.extractions set candidate_status='needs_review',requires_confirmation=true where id=e.id;
  update public.inbound_receipts set status='candidate_created',extraction_id=e.id,lease_until=null,error_code=null where provider_event_id=p_event;
  return jsonb_build_object('status','candidate_created','candidateId',e.id,'requiresConfirmation',true);
end $$;

create or replace function public.fail_inbound(p_event text,p_error text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.inbound_receipts;
begin
  select * into r from public.inbound_receipts where provider_event_id=p_event for update;
  if not found then raise exception 'inbound receipt unavailable'; end if;
  if r.status='candidate_created' then return jsonb_build_object('status',r.status,'requiresConfirmation',true); end if;
  update public.inbound_receipts set status='recovery_required',lease_until=null,error_code=left(coalesce(p_error,'candidate_processing_failed'),120)
    where provider_event_id=p_event;
  return jsonb_build_object('status','recovery_required','attempts',r.attempt_count);
end $$;

revoke all on function public.create_inbound_route(uuid),public.rotate_inbound_route(uuid),public.revoke_inbound_route(uuid),public.reserve_inbound(text,text),public.reserve_inbound(text,text,text),public.complete_inbound(text),public.fail_inbound(text,text) from public,anon,authenticated;
grant execute on function public.create_inbound_route(uuid),public.rotate_inbound_route(uuid),public.revoke_inbound_route(uuid),public.reserve_inbound(text,text),public.reserve_inbound(text,text,text),public.complete_inbound(text),public.fail_inbound(text,text) to service_role;
