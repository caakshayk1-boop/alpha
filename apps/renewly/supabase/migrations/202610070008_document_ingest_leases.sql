-- A storage/provider request cannot share a transaction with Postgres. Leases
-- serialize live attempts; expired/uncertain attempts require explicit recovery.
-- Every attempt has its own server-generated path, so a superseded worker can
-- never overwrite or remove a later attempt's retained object.
create table public.document_ingestions (
  document_id uuid primary key references public.documents(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  lease_token uuid not null default gen_random_uuid(),
  lease_until timestamptz,
  attempts integer not null default 1 check (attempts between 1 and 3),
  state text not null check (state in ('reserved','uploading','uploaded','extracting','candidate_ready','cleaning','complete','recovery_required')),
  extraction_id uuid references public.extractions(id),
  abandoned_paths text[] not null default '{}',
  foreign key (document_id,user_id) references public.documents(id,user_id) on delete cascade,
  check (state not in ('candidate_ready','cleaning','complete') or extraction_id is not null)
);
alter table public.document_ingestions enable row level security;
revoke all on public.document_ingestions from public,anon,authenticated;
grant all on public.document_ingestions to service_role;

create function public.guard_document_candidate_marker() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='UPDATE' and old.extraction_id is not null and new.extraction_id is distinct from old.extraction_id then
    raise exception 'document candidate marker is final';
  end if;
  if new.extraction_id is not null and not exists(select 1 from public.extractions e
    where e.id=new.extraction_id and e.document_id=new.document_id and e.user_id=new.user_id) then
    raise exception 'document candidate ownership mismatch';
  end if;
  return new;
end $$;
create trigger guard_document_candidate_marker before insert or update on public.document_ingestions
  for each row execute function public.guard_document_candidate_marker();

-- Existing records are not treated as permission to repeat an uncertain upload
-- or model call. Preserve the existing candidate (including its final decision).
insert into public.document_ingestions(document_id,user_id,state,extraction_id)
select d.id,d.user_id,
  case when e.id is null then 'recovery_required'
    when d.retention_mode='retained' or d.storage_deleted_at is not null then 'complete'
    else 'candidate_ready' end,e.id
from public.documents d left join lateral (
  select id from public.extractions where document_id=d.id and user_id=d.user_id
  order by created_at desc,id limit 1
) e on true where d.content_hash is not null;

-- The old upload-first API is no longer an executable service API. Retain the
-- function for migration compatibility/legacy diagnostics only.
revoke execute on function public.reserve_document(uuid,text,text,integer,text,text) from service_role;

create function public.reserve_document_ingest(
  p_user uuid,p_content_hash text,p_mime_type text,p_size integer,p_retention text,p_recover boolean default false
) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.documents; r public.document_ingestions; t uuid; path text; claimed boolean:=false; result_state text; deduped boolean:=false;
begin
  if p_user is null or p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$'
    or p_mime_type is null or p_mime_type not in ('application/pdf','image/jpeg','image/png','text/plain')
    or p_size is null or p_size not between 1 and 10485760
    or p_retention is null or p_retention not in ('ephemeral','retained') or p_recover is null then
    raise exception 'invalid document';
  end if;
  -- All operations use profile -> receipt -> document lock order. This also
  -- serializes initial owner/hash insertion without a uniqueness-race loser.
  perform 1 from public.profiles where id=p_user and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  select * into d from public.documents where user_id=p_user and content_hash=p_content_hash;
  if not found then
    t:=gen_random_uuid();
    path:=p_user::text || '/' || p_content_hash || '/' || t::text || '.' ||
      case p_mime_type when 'application/pdf' then 'pdf' when 'image/jpeg' then 'jpg' when 'image/png' then 'png' else 'txt' end;
    insert into public.documents(user_id,object_path,mime_type,size_bytes,content_hash,retention_mode)
      values(p_user,path,p_mime_type,p_size,p_content_hash,p_retention) returning * into d;
    insert into public.document_ingestions(document_id,user_id,lease_token,lease_until,state)
      values(d.id,p_user,t,clock_timestamp()+interval '120 seconds','reserved') returning * into r;
    claimed:=true;
  else
    deduped:=true;
    select * into r from public.document_ingestions where document_id=d.id and user_id=p_user for update;
    if not found then raise exception 'document recovery required'; end if;
    -- Original metadata/retention is authoritative on dedupe. A later caller
    -- cannot turn extract-and-delete into retention (or delete a retained winner).
    if r.state='complete' then result_state:='complete';
    elsif r.lease_until > clock_timestamp() then result_state:='in_progress';
    elsif not p_recover then result_state:='recovery_required';
    elsif r.attempts>=3 then result_state:='recovery_exhausted';
    else
      t:=gen_random_uuid();
      if r.extraction_id is null then
        path:=p_user::text || '/' || p_content_hash || '/' || t::text || '.' ||
          case d.mime_type when 'application/pdf' then 'pdf' when 'image/jpeg' then 'jpg' when 'image/png' then 'png' else 'txt' end;
        update public.document_ingestions set abandoned_paths=array_append(abandoned_paths,d.object_path) where document_id=d.id;
        update public.documents set object_path=path,storage_deleted_at=null where id=d.id returning * into d;
      end if;
      update public.document_ingestions set lease_token=t,lease_until=clock_timestamp()+interval '120 seconds',
        attempts=attempts+1,state=case when extraction_id is null then 'reserved' else 'candidate_ready' end
        where document_id=d.id returning * into r;
      claimed:=true;
    end if;
  end if;
  return jsonb_build_object('document',to_jsonb(d),'claimed',claimed,'state',coalesce(result_state,r.state),
    'lease_token',case when claimed then r.lease_token else null end,'extraction_id',r.extraction_id,'deduplicated',deduped);
end $$;

create function public.document_ingest_step(p_user uuid,p_document uuid,p_token uuid,p_step text,p_text boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.document_ingestions; d public.documents; next_state text;
begin
  perform 1 from public.profiles where id=p_user and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  select * into r from public.document_ingestions where document_id=p_document and user_id=p_user for update;
  if not found or p_token is null or r.lease_token<>p_token or r.lease_until is null or r.lease_until<=clock_timestamp() then
    raise exception 'document lease unavailable';
  end if;
  select * into d from public.documents where id=p_document and user_id=p_user for update;
  if p_step='upload' and r.state='reserved' then next_state:='uploading';
  elsif p_step='uploaded' and r.state='uploading' then next_state:='uploaded';
  elsif p_step='extract' and r.state='uploaded' then
    if p_text then perform public.consume_quota(p_user,'extraction'); end if;
    next_state:='extracting';
  elsif p_step='cleanup' and r.state='candidate_ready' and d.retention_mode='ephemeral' then next_state:='cleaning';
  elsif p_step='deleted' and r.state='cleaning' and d.retention_mode='ephemeral' then
    update public.documents set storage_deleted_at=clock_timestamp() where id=d.id;
    next_state:='complete';
  else raise exception 'invalid document transition'; end if;
  update public.document_ingestions set state=next_state,
    lease_until=case when next_state='complete' then null else lease_until end where document_id=d.id;
  return jsonb_build_object('object_path',d.object_path,'state',next_state);
end $$;

create function public.complete_document_ingest(p_user uuid,p_document uuid,p_token uuid,p_candidate jsonb,p_adapter text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.document_ingestions; d public.documents; e uuid;
begin
  perform 1 from public.profiles where id=p_user and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  select * into r from public.document_ingestions where document_id=p_document and user_id=p_user for update;
  if not found or p_token is null or r.lease_token<>p_token or r.lease_until is null or r.lease_until<=clock_timestamp() then
    raise exception 'document lease unavailable';
  end if;
  select * into d from public.documents where id=p_document and user_id=p_user for update;
  -- Candidate + final marker are one transaction; never replace or reopen one.
  if r.extraction_id is not null then return jsonb_build_object('extraction_id',r.extraction_id); end if;
  if r.state<>'extracting' then raise exception 'invalid document transition'; end if;
  insert into public.extractions(user_id,document_id,candidate,adapter,requires_confirmation,candidate_status)
    values(p_user,p_document,p_candidate,p_adapter,true,'needs_review') returning id into e;
  update public.document_ingestions set extraction_id=e,
    state=case when d.retention_mode='retained' then 'complete' else 'candidate_ready' end,
    lease_until=case when d.retention_mode='retained' then null else lease_until end where document_id=d.id;
  return jsonb_build_object('extraction_id',e);
end $$;

-- Storage metadata insertion is fenced too, not just an HTTP preflight. Lock the
-- profile so an insertion cannot commit after deletion's fence. No upserts.
create function public.guard_document_upload() returns trigger
language plpgsql security definer set search_path='' as $$
declare u uuid; legacy boolean;
begin
  if new.bucket_id<>'documents' then return new; end if;
  if current_setting('role',true) in ('authenticated','anon') then
    raise exception 'server upload required' using errcode='42501';
  end if;
  select d.user_id,d.content_hash is null into u,legacy from public.documents d where d.object_path=new.name;
  if u is null then raise exception 'document lease unavailable'; end if;
  perform 1 from public.profiles where id=u and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  -- Legacy unhashed documents predate the lease API; retain existing fixtures
  -- and server maintenance support, never used by the ingestion endpoint.
  if legacy then return new; end if;
  perform 1 from public.document_ingestions r join public.documents d on d.id=r.document_id
    where d.object_path=new.name and r.user_id=u and r.state='uploading' and r.lease_until>clock_timestamp();
  if not found then raise exception 'document lease unavailable'; end if;
  return new;
end $$;
create trigger guard_document_upload before insert or update on storage.objects
  for each row execute function public.guard_document_upload();

create function public.guard_final_document_candidate() returns trigger
language plpgsql set search_path='' as $$
begin
  if old.document_id is not null and old.candidate_status in ('confirmed','discarded') and
    (new.candidate is distinct from old.candidate or new.adapter is distinct from old.adapter or
     new.document_id is distinct from old.document_id or new.requires_confirmation is distinct from old.requires_confirmation) then
    raise exception 'candidate decision is final';
  end if;
  return new;
end $$;
create trigger guard_final_document_candidate before update on public.extractions
  for each row execute function public.guard_final_document_candidate();

revoke all on function public.reserve_document_ingest(uuid,text,text,integer,text,boolean),
  public.document_ingest_step(uuid,uuid,uuid,text,boolean),public.complete_document_ingest(uuid,uuid,uuid,jsonb,text),
  public.guard_document_upload(),public.guard_final_document_candidate(),public.guard_document_candidate_marker() from public,anon,authenticated;
grant execute on function public.reserve_document_ingest(uuid,text,text,integer,text,boolean),
  public.document_ingest_step(uuid,uuid,uuid,text,boolean),public.complete_document_ingest(uuid,uuid,uuid,jsonb,text) to service_role;
