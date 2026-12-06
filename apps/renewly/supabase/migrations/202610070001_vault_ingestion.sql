-- Vault ingestion is server-owned. Legacy fixture rows may have no hash; every
-- row created through reserve_document has one and participates in deduplication.
alter table public.documents add column if not exists content_hash text check (content_hash is null or content_hash ~ '^[0-9a-f]{64}$');
alter table public.documents add column if not exists retention_mode text not null default 'ephemeral' check (retention_mode in ('ephemeral','retained'));
alter table public.documents add column if not exists storage_deleted_at timestamptz;
create unique index if not exists documents_user_hash on public.documents(user_id,content_hash) where content_hash is not null;

alter table public.extractions drop constraint if exists extractions_adapter_check;
alter table public.extractions add constraint extractions_adapter_check check (adapter in ('regex','model','unavailable'));

create or replace function public.reserve_document(
  p_user uuid, p_content_hash text, p_mime_type text, p_size integer,
  p_object_path text, p_retention text
) returns table(document_id uuid, created boolean, object_path text, retention_mode text)
language plpgsql security definer set search_path='' as $$
declare existing public.documents;
begin
  if p_user is null or p_content_hash !~ '^[0-9a-f]{64}$'
    or p_mime_type not in ('application/pdf','image/jpeg','image/png','text/plain')
    or p_size not between 1 and 10485760
    or p_object_path is null or p_object_path <> p_user::text || '/' || p_content_hash || split_part(p_object_path, p_content_hash, 2)
    or p_retention not in ('ephemeral','retained') then
    raise exception 'invalid document';
  end if;
  perform 1 from public.profiles where id=p_user and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  select * into existing from public.documents where user_id=p_user and content_hash=p_content_hash for update;
  if found then
    return query select existing.id,false,existing.object_path,existing.retention_mode;
    return;
  end if;
  insert into public.documents(user_id,object_path,mime_type,size_bytes,content_hash,retention_mode)
    values(p_user,p_object_path,p_mime_type,p_size,p_content_hash,p_retention)
    returning id, true, public.documents.object_path, public.documents.retention_mode
    into document_id,created,object_path,retention_mode;
  return next;
end $$;

revoke all on function public.reserve_document(uuid,text,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.reserve_document(uuid,text,text,integer,text,text) to service_role;
