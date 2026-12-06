-- Each logical digest has at most one provider attempt; expired pre-send leases
-- can be reclaimed, but a crash during/after sending becomes ambiguous.
create function public.claim_digest(p_lease_seconds integer default 120) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d public.digest_outbox; payload jsonb;
begin
  if p_lease_seconds not between 30 and 300 or p_lease_seconds is null then raise exception 'invalid lease'; end if;
  update public.digest_outbox set state='ambiguous',completed_at=now() where state='sending' and lease_until<now();
  update public.reminders r set state='ambiguous' from public.digest_reminders dr,public.digest_outbox o
    where r.id=dr.reminder_id and dr.digest_id=o.id and o.state='ambiguous' and r.state='pending';
  insert into public.digest_outbox(user_id,local_day,timezone)
    select distinct r.user_id,(now() at time zone p.timezone)::date,p.timezone
    from public.reminders r join public.profiles p on p.id=r.user_id
    where r.state='pending' and r.scheduled_at<=now() and not p.deleting
      and not exists(select 1 from public.digest_reminders dr where dr.reminder_id=r.id)
    on conflict(user_id,local_day) do nothing;
  select o.* into d from public.digest_outbox o join public.profiles p on p.id=o.user_id
    where not p.deleting and o.provider_attempts=0 and (o.state='pending' or (o.state='leased' and o.lease_until<now()))
    order by o.created_at for update of o skip locked limit 1;
  if not found then return null; end if;
  update public.digest_outbox set state='leased',lease_token=gen_random_uuid(),lease_until=now()+make_interval(secs=>p_lease_seconds),claims=claims+1 where id=d.id returning * into d;
  insert into public.digest_reminders(digest_id,reminder_id,user_id)
    select d.id,r.id,d.user_id from public.reminders r
    where r.user_id=d.user_id and r.state='pending' and r.scheduled_at<=now()
    on conflict(reminder_id) do nothing;
  select jsonb_build_object('id',d.id,'leaseToken',d.lease_token,'userId',d.user_id,'localDay',d.local_day) into payload;
  return payload;
end $$;

create function public.begin_digest(p_id uuid,p_lease_token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d public.digest_outbox; n integer;
begin
  select * into d from public.digest_outbox where id=p_id and lease_token=p_lease_token and state='leased' and lease_until>now() for update;
  if not found then raise exception 'lease unavailable'; end if;
  perform 1 from public.profiles where id=d.user_id and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  select count(*) into n from public.digest_reminders dr join public.reminders r on r.id=dr.reminder_id
    where dr.digest_id=d.id and r.state='pending';
  if n=0 then
    update public.digest_outbox set state='failed',completed_at=now() where id=d.id;
    return null;
  end if;
  update public.digest_outbox set state='sending',provider_attempts=1 where id=d.id;
  -- Provider gets count only: no private titles, reference numbers or notes.
  return jsonb_build_object('id',d.id,'count',n,'tokens',coalesce((select jsonb_agg(token) from public.push_tokens where user_id=d.user_id),'[]'::jsonb));
end $$;

create function public.finish_digest(p_id uuid,p_lease_token uuid,p_outcome text,p_receipt text default null) returns void
language plpgsql security definer set search_path='' as $$
declare d public.digest_outbox;
begin
  if p_outcome not in ('delivered','failed','ambiguous') or p_outcome is null or length(p_receipt)>512 then raise exception 'invalid outcome'; end if;
  select * into d from public.digest_outbox where id=p_id and lease_token=p_lease_token and state='sending' for update;
  if not found then raise exception 'attempt unavailable'; end if;
  update public.digest_outbox set state=p_outcome,provider_receipt=p_receipt,completed_at=now() where id=d.id;
  update public.reminders r set state=p_outcome from public.digest_reminders dr where dr.digest_id=d.id and r.id=dr.reminder_id and r.state='pending';
end $$;

revoke all on function public.claim_digest(integer),public.begin_digest(uuid,uuid),public.finish_digest(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.claim_digest(integer),public.begin_digest(uuid,uuid),public.finish_digest(uuid,uuid,text,text) to service_role;

-- Rotation means changing token_hash and version, never exposing inbound tokens to clients.
create table public.inbound_routes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  version integer not null default 1 check (version>0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.inbound_receipts (
  provider_event_id text primary key check (length(provider_event_id) between 1 and 200),
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.inbound_routes enable row level security;
alter table public.inbound_receipts enable row level security;
revoke all on public.inbound_routes,public.inbound_receipts from anon,authenticated;
grant all on public.inbound_routes,public.inbound_receipts to service_role;

-- Atomic idempotent inbound quota reservation prevents concurrency-based replays.
create function public.reserve_inbound(p_event text,p_token_hash text) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid;
begin
  select user_id into u from public.inbound_routes where token_hash=p_token_hash and active;
  if u is null then raise exception 'route unavailable'; end if;
  insert into public.inbound_receipts(provider_event_id,user_id) values(p_event,u) on conflict do nothing;
  if not found then return null; end if;
  perform public.consume_quota(u,'inbound');
  return u;
end $$;
revoke all on function public.reserve_inbound(text,text) from public,anon,authenticated;
grant execute on function public.reserve_inbound(text,text) to service_role;
