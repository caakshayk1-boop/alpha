create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (length(display_name) <= 120),
  timezone text not null default 'UTC',
  reminder_minute integer not null default 540 check (reminder_minute between 0 and 1439),
  quiet_start integer not null default 1320 check (quiet_start between 0 and 1439),
  quiet_end integer not null default 480 check (quiet_end between 0 and 1439),
  deleting boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  expires_at date check (expires_at between date '0001-01-01' and date '9999-12-31'),
  timezone text not null default 'UTC',
  amount_minor bigint check (amount_minor between 0 and 9007199254740991),
  currency text check (currency ~ '^[A-Z]{3}$'),
  category text check (length(category) <= 100),
  provider text check (length(provider) <= 200),
  reference_number text check (length(reference_number) <= 200),
  renewal_cycle text not null default 'none' check (renewal_cycle in ('none','monthly','quarterly','annual','biennial','custom')),
  cycle_months integer check (cycle_months between 1 and 120),
  anchor_day integer check (anchor_day between 1 and 31),
  reminder_offsets integer[] not null default '{30,7,1,0}',
  status text not null default 'incomplete' check (status in ('active','incomplete','dismissed','expired')),
  source text not null default 'manual' check (source in ('manual','starter','email','photo','file')),
  notes text check (length(notes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check ((amount_minor is null) = (currency is null)),
  check ((expires_at is null and status = 'incomplete') or (expires_at is not null and status <> 'incomplete')),
  check (expires_at is null or anchor_day is not null),
  check ((renewal_cycle = 'custom' and cycle_months is not null) or (renewal_cycle <> 'custom' and cycle_months is null)),
  check ((cardinality(reminder_offsets)=0 or array_ndims(reminder_offsets)=1) and cardinality(reminder_offsets) between 0 and 12 and array_position(reminder_offsets, null) is null and 0 <= all(reminder_offsets) and 3650 >= all(reminder_offsets))
);
create index items_user_date on public.items(user_id, expires_at);

create table public.item_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null,
  type text not null check (type in ('created','updated','renewed','dismissed')),
  occurred_at timestamptz not null default now(),
  previous_date date,
  next_date date,
  foreign key (item_id,user_id) references public.items(id,user_id) on delete cascade
);
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null,
  expiry_date date not null,
  offset_days integer not null,
  scheduled_at timestamptz not null,
  state text not null default 'pending' check (state in ('pending','delivered','failed','ambiguous','superseded')),
  unique (id,user_id),
  unique (item_id,expiry_date,offset_days),
  foreign key (item_id,user_id) references public.items(id,user_id) on delete cascade
);
create index reminders_due on public.reminders(scheduled_at) where state='pending';
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid,
  object_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png','text/plain')),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now(),
  unique (id,user_id),
  check (object_path like user_id::text || '/%'),
  foreign key (item_id,user_id) references public.items(id,user_id) on delete cascade
);
create table public.extractions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_id uuid,
  candidate jsonb not null check (jsonb_typeof(candidate) = 'object'),
  adapter text not null check (adapter in ('regex','model')),
  requires_confirmation boolean not null default true check (requires_confirmation),
  created_at timestamptz not null default now(),
  foreign key (document_id,user_id) references public.documents(id,user_id) on delete cascade
);
create table public.subscriptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  tier text not null default 'free' check (tier in ('free','plus')),
  valid_until timestamptz,
  provider_reference text unique,
  updated_at timestamptz not null default now()
);
create table public.usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  period date not null,
  kind text not null check (kind in ('extraction','inbound')),
  count integer not null default 0 check (count >= 0),
  primary key (user_id,period,kind)
);
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text not null unique check (length(token) between 1 and 512),
  platform text not null check (platform in ('ios','android')),
  created_at timestamptz not null default now()
);
create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (name in ('onboarding_completed','item_created','item_renewed','capture_confirmed','export_requested')),
  occurred_at timestamptz not null default now()
  -- Deliberately no arbitrary properties: no titles, notes, documents or content.
);
create table public.digest_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  local_day date not null,
  timezone text not null,
  state text not null default 'pending' check (state in ('pending','leased','sending','delivered','ambiguous','failed')),
  lease_token uuid,
  lease_until timestamptz,
  claims integer not null default 0,
  provider_attempts integer not null default 0 check (provider_attempts between 0 and 1),
  provider_receipt text check (length(provider_receipt) <= 512),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id,local_day),
  unique (id,user_id)
);
create table public.digest_reminders (
  digest_id uuid not null,
  reminder_id uuid not null,
  user_id uuid not null,
  primary key (digest_id,reminder_id),
  unique (reminder_id),
  foreign key (digest_id,user_id) references public.digest_outbox(id,user_id) on delete cascade,
  foreign key (reminder_id,user_id) references public.reminders(id,user_id) on delete cascade
);

-- Remove Supabase's permissive default grants before adding the exact client surface.
do $$ declare t text; begin
  foreach t in array array['profiles','items','item_events','reminders','documents','extractions','subscriptions','usage','push_tokens','analytics_events','digest_outbox','digest_reminders'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon, authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy own_read on public.%I for select to authenticated using (%I = auth.uid())',t,case when t='profiles' then 'id' else 'user_id' end);
  end loop;
end $$;
grant update(display_name) on public.profiles to authenticated;
create policy own_profile_update on public.profiles for update to authenticated using (id=auth.uid() and not deleting) with check (id=auth.uid() and not deleting);
grant insert(id,title,expires_at,timezone,amount_minor,currency,category,provider,reference_number,renewal_cycle,cycle_months,anchor_day,reminder_offsets,status,source,notes) on public.items to authenticated;
grant update(title,expires_at,timezone,amount_minor,currency,category,provider,reference_number,renewal_cycle,cycle_months,anchor_day,reminder_offsets,status,notes) on public.items to authenticated;
grant delete on public.items to authenticated;
create policy own_item_insert on public.items for insert to authenticated with check (user_id=auth.uid() and exists(select 1 from public.profiles where id=auth.uid() and not deleting));
create policy own_item_update on public.items for update to authenticated using (user_id=auth.uid() and exists(select 1 from public.profiles where id=auth.uid() and not deleting)) with check (user_id=auth.uid());
create policy own_item_delete on public.items for delete to authenticated using (user_id=auth.uid() and exists(select 1 from public.profiles where id=auth.uid() and not deleting));

create function public.bootstrap_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles(id) values(new.id);
  insert into public.subscriptions(user_id) values(new.id);
  return new;
end $$;
revoke all on function public.bootstrap_user() from public,anon,authenticated;
create trigger bootstrap_user after insert on auth.users for each row execute function public.bootstrap_user();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('documents','documents',false,10485760,array['application/pdf','image/jpeg','image/png','text/plain'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy renewly_documents_read on storage.objects for select to authenticated using (
  bucket_id='documents' and (storage.foldername(name))[1]=auth.uid()::text
  and exists(select 1 from public.documents d where d.object_path=name and d.user_id=auth.uid())
);
-- No client INSERT/UPDATE/DELETE storage policies: document ingestion is server-owned.
