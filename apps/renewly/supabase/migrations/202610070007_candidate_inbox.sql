-- A confirmation receipt survives ordinary item deletion so an uncertain retry
-- never recreates an item. Account erasure still cascades the extraction itself.
-- This is an immutable receipt UUID, not a live FK: ownership is checked by the
-- transition trigger while the newly inserted item exists.
alter table public.extractions add column confirmed_item_id uuid;
alter table public.extractions add constraint extractions_confirmation_receipt
  check ((candidate_status='confirmed') = (confirmed_item_id is not null));
create unique index extractions_confirmed_item on public.extractions(confirmed_item_id)
  where confirmed_item_id is not null;

-- Preserve the existing owner-only SELECT policy and server-only writes. Expose
-- just the inbox projection (neither provider event IDs nor receipt internals).
revoke all on public.extractions from anon,authenticated;
grant select(id,candidate,adapter,created_at,candidate_status,document_id)
  on public.extractions to authenticated;

create function public.guard_extraction_decision() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    if new.candidate_status='confirmed' or new.confirmed_item_id is not null then
      raise exception 'explicit confirmation required';
    end if;
  else
    if new.id<>old.id or new.user_id<>old.user_id then raise exception 'immutable identity'; end if;
    if old.candidate_status in ('confirmed','discarded') and
      (new.candidate_status is distinct from old.candidate_status or
       new.confirmed_item_id is distinct from old.confirmed_item_id) then
      raise exception 'candidate decision is final';
    end if;
    if new.candidate_status='confirmed' and old.candidate_status<>'confirmed' then
      if old.candidate_status<>'needs_review' then raise exception 'candidate cannot be confirmed'; end if;
      perform 1 from public.items where id=new.confirmed_item_id and user_id=new.user_id for key share;
      if not found then raise exception 'confirmation item unavailable'; end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function public.guard_extraction_decision() from public,anon,authenticated;
create trigger guard_extraction_decision before insert or update on public.extractions
  for each row execute function public.guard_extraction_decision();

create function public.confirm_extraction(p_extraction_id uuid,p_item jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); e public.extractions; i public.items; field text; value jsonb;
begin
  if u is null then raise exception 'authentication required' using errcode='42501'; end if;
  -- Match guard_item's advisory -> profile order before locking a candidate.
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  perform 1 from public.profiles where id=u and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  select * into e from public.extractions where id=p_extraction_id and user_id=u for update;
  if not found then raise exception 'candidate not found'; end if;
  -- Retry is receipt lookup, not an item edit (even for a different/invalid body).
  if e.candidate_status='confirmed' then
    return jsonb_build_object('itemId',e.confirmed_item_id,'status','confirmed');
  end if;
  if e.candidate_status<>'needs_review' then raise exception 'candidate cannot be confirmed'; end if;

  if p_item is null or jsonb_typeof(p_item)<>'object' then raise exception 'invalid item payload' using errcode='22023'; end if;
  if not p_item ?& array['id','title','timezone','renewal_cycle','reminder_offsets','status','source'] then
    raise exception 'invalid item payload' using errcode='22023';
  end if;
  for field,value in select kv.key,kv.value from jsonb_each(p_item) kv loop
    if field not in ('id','title','expires_at','timezone','amount_minor','currency','category','provider',
      'reference_number','renewal_cycle','cycle_months','anchor_day','reminder_offsets','status','source','notes') then
      raise exception 'invalid item payload' using errcode='22023';
    end if;
    if field in ('id','title','timezone','renewal_cycle','status','source') then
      if jsonb_typeof(value)<>'string' then raise exception 'invalid item payload' using errcode='22023'; end if;
    elsif field in ('expires_at','currency','category','provider','reference_number','notes') then
      if jsonb_typeof(value) not in ('string','null') then raise exception 'invalid item payload' using errcode='22023'; end if;
    elsif field in ('amount_minor','cycle_months','anchor_day') then
      if jsonb_typeof(value)<>'null' and
        (jsonb_typeof(value)<>'number' or value::text !~ '^[0-9]+$') then
        raise exception 'invalid item payload' using errcode='22023';
      end if;
    elsif field='reminder_offsets' then
      if jsonb_typeof(value)<>'array' then raise exception 'invalid item payload' using errcode='22023'; end if;
      if exists(select 1 from jsonb_array_elements(value) off
        where jsonb_typeof(off)<>'number' or off::text !~ '^[0-9]+$') then
        raise exception 'invalid item payload' using errcode='22023';
      end if;
    end if;
  end loop;
  if (p_item->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or (p_item->>'expires_at') is not null and (p_item->>'expires_at') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'invalid item payload' using errcode='22023';
  end if;
  -- Typed decoding follows strict JSON checks; the ordinary item constraints and
  -- triggers remain authoritative for dates, money, recurrence and reminders.
  select * into i from jsonb_populate_record(null::public.items,p_item);
  insert into public.items(id,user_id,title,expires_at,timezone,amount_minor,currency,category,provider,
    reference_number,renewal_cycle,cycle_months,anchor_day,reminder_offsets,status,source,notes)
  values(i.id,u,i.title,i.expires_at,i.timezone,i.amount_minor,i.currency,i.category,i.provider,
    i.reference_number,i.renewal_cycle,i.cycle_months,i.anchor_day,i.reminder_offsets,i.status,i.source,i.notes);
  update public.extractions set candidate_status='confirmed',confirmed_item_id=i.id
    where id=e.id and user_id=u;
  return jsonb_build_object('itemId',i.id,'status','confirmed');
end $$;

create function public.discard_extraction(p_extraction_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); e public.extractions;
begin
  if u is null then raise exception 'authentication required' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  perform 1 from public.profiles where id=u and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  select * into e from public.extractions where id=p_extraction_id and user_id=u for update;
  if not found then raise exception 'candidate not found'; end if;
  if e.candidate_status='confirmed' then raise exception 'confirmed candidate cannot be discarded'; end if;
  if e.candidate_status<>'discarded' then
    update public.extractions set candidate_status='discarded' where id=e.id and user_id=u;
  end if;
  return jsonb_build_object('status','discarded');
end $$;

revoke all on function public.confirm_extraction(uuid,jsonb),public.discard_extraction(uuid) from public,anon,authenticated;
grant execute on function public.confirm_extraction(uuid,jsonb),public.discard_extraction(uuid) to authenticated,service_role;

-- A crash between candidate insertion and receipt completion must not reopen a
-- decision the user already made. Failed processing can still return to review.
create or replace function public.complete_inbound(p_event text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.inbound_receipts; e public.extractions;
begin
  select * into r from public.inbound_receipts where provider_event_id=p_event for update;
  if not found then raise exception 'inbound receipt unavailable'; end if;
  if r.status='candidate_created' then
    return jsonb_build_object('status',r.status,'candidateId',r.extraction_id,'requiresConfirmation',true);
  end if;
  select * into e from public.extractions where provider_event_id=p_event and user_id=r.user_id for update;
  if not found then raise exception 'candidate unavailable'; end if;
  if e.candidate_status='failed' then
    update public.extractions set candidate_status='needs_review',requires_confirmation=true where id=e.id;
  end if;
  update public.inbound_receipts set status='candidate_created',extraction_id=e.id,lease_until=null,error_code=null
    where provider_event_id=p_event;
  return jsonb_build_object('status','candidate_created','candidateId',e.id,'requiresConfirmation',true);
end $$;
revoke all on function public.complete_inbound(text) from public,anon,authenticated;
grant execute on function public.complete_inbound(text) to service_role;
