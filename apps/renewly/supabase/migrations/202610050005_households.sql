-- Opt-in companion access: no ALTER/backfill of legacy items or personal data.
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  owner_role text not null default 'owner' check (owner_role='owner'),
  owner_status text not null default 'active' check (owner_status='active'),
  created_at timestamptz not null default now()
);
create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner','adult','contributor','child')),
  status text not null check (status in ('invited','active','revoked')),
  created_at timestamptz not null default now(),
  primary key (household_id,user_id),
  unique (household_id,user_id,role,status)
);
create unique index household_single_owner on public.household_members(household_id) where role='owner';
create index household_members_user on public.household_members(user_id,household_id);
create table public.household_invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid references public.profiles(id) on delete set null,
  role text not null check (role in ('adult','contributor','child')),
  status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_version integer not null default 1 check (token_version > 0),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  revoked_at timestamptz,
  unique (id,household_id),
  check ((status='accepted' and accepted_at is not null) or (status<>'accepted')),
  check ((status='revoked' and revoked_at is not null) or (status<>'revoked'))
);
create unique index household_pending_invitation on public.household_invitations(household_id,invitee_id)
  where status='pending';
create index household_invitations_invitee on public.household_invitations(invitee_id,status);
-- A household cannot commit without its designated active owner membership.
alter table public.households add constraint household_active_owner
  foreign key (id,owner_id,owner_role,owner_status)
  references public.household_members(household_id,user_id,role,status)
  deferrable initially deferred;
create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  unique (id,household_id)
);
create table public.responsibility_access (
  item_id uuid primary key,
  item_owner_id uuid not null,
  household_id uuid not null,
  visibility text not null default 'private' check (visibility in ('private','selected','household')),
  selected_member_ids uuid[] not null default '{}',
  assignee_id uuid,
  space_id uuid,
  foreign key (item_id,item_owner_id) references public.items(id,user_id) on delete cascade,
  foreign key (household_id,item_owner_id) references public.household_members(household_id,user_id) on delete cascade,
  foreign key (household_id,assignee_id) references public.household_members(household_id,user_id),
  foreign key (space_id,household_id) references public.spaces(id,household_id),
  check ((visibility='selected' and cardinality(selected_member_ids)>0) or
         (visibility<>'selected' and cardinality(selected_member_ids)=0)),
  check (cardinality(selected_member_ids)<=100 and
         (cardinality(selected_member_ids)=0 or array_ndims(selected_member_ids)=1) and
         array_position(selected_member_ids,null) is null)
);
create index responsibility_access_household on public.responsibility_access(household_id);
create table public.permission_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  target_id uuid not null,
  action text not null check (action in ('member.invited','member.invitation_rotated','member.invitation_expired','member.joined','member.role_changed','member.revoked','visibility.changed','assignment.changed')),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata)='object'),
  occurred_at timestamptz not null default now()
  -- Targets are profile IDs for member actions and item IDs otherwise. No content.
);
create index permission_events_household on public.permission_events(household_id,occurred_at);

-- Definers read authoritative rows without invoking their RLS policies recursively.
-- These helpers expose only the caller's own role or a visibility boolean.
create function public.household_role(p_household uuid) returns text
language sql stable security definer set search_path='' as $$
  select m.role from public.household_members m join public.profiles p on p.id=m.user_id
  where m.household_id=p_household and m.user_id=auth.uid() and m.status='active' and not p.deleting;
$$;
create function public.can_read_household_item(p_item uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.responsibility_access a
    join public.household_members o on o.household_id=a.household_id and o.user_id=a.item_owner_id and o.status='active'
    join public.profiles op on op.id=o.user_id and not op.deleting
    -- Whole item rows include financial/reference/notes fields. Until a guardian
    -- field-level projection exists, child roles receive no shared item access.
    join public.household_members v on v.household_id=a.household_id and v.user_id=auth.uid() and v.status='active' and v.role<>'child'
    join public.profiles vp on vp.id=v.user_id and not vp.deleting
    where a.item_id=p_item and (a.item_owner_id=auth.uid() or a.visibility='household'
      or (a.visibility='selected' and auth.uid()=any(a.selected_member_ids)))
  );
$$;

-- All household mutation RPCs share this transaction lock, then recheck membership.
-- Direct service writes are trusted; service callers must use the same RPC boundary
-- for serialization/audit. Structural FKs and recipient trigger still apply to them.
create function public.lock_household(p_household uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('household:' || p_household::text,0));
end $$;
create function public.require_household_owner(p_household uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform public.lock_household(p_household);
  if public.household_role(p_household) is distinct from 'owner' then
    raise exception 'active household owner required' using errcode='42501';
  end if;
end $$;

create function public.guard_responsibility_access() returns trigger
language plpgsql security definer set search_path='' as $$
declare recipient uuid;
begin
  perform public.lock_household(new.household_id);
  if tg_op='UPDATE' and (new.item_id<>old.item_id or new.item_owner_id<>old.item_owner_id or new.household_id<>old.household_id) then
    raise exception 'immutable access identity' using errcode='23514';
  end if;
  if not exists(select 1 from public.household_members m join public.profiles p on p.id=m.user_id
    where m.household_id=new.household_id and m.user_id=new.item_owner_id and m.status='active' and not p.deleting) then
    raise exception 'active item owner membership required' using errcode='23514';
  end if;
  if cardinality(new.selected_member_ids)<>(select count(distinct u) from unnest(new.selected_member_ids) u) then
    raise exception 'duplicate recipients' using errcode='23514';
  end if;
  foreach recipient in array new.selected_member_ids loop
    if not exists(select 1 from public.household_members m join public.profiles p on p.id=m.user_id
      where m.household_id=new.household_id and m.user_id=recipient and m.status='active' and not p.deleting) then
      raise exception 'active same-household recipient required' using errcode='23514';
    end if;
  end loop;
  if new.assignee_id is not null and (not exists(select 1 from public.household_members m join public.profiles p on p.id=m.user_id
      where m.household_id=new.household_id and m.user_id=new.assignee_id and m.status='active' and m.role<>'child' and not p.deleting)
    or not (new.assignee_id=new.item_owner_id or new.visibility='household'
      or (new.visibility='selected' and new.assignee_id=any(new.selected_member_ids)))) then
    raise exception 'visible active same-household assignee required' using errcode='23514';
  end if;
  return new;
end $$;
create trigger guard_responsibility_access before insert or update on public.responsibility_access
  for each row execute function public.guard_responsibility_access();

-- Cascaded account erasure must not be blocked by an assigned member FK or leave
-- selected recipients behind. This also fences trusted direct revocation writes.
create function public.withdraw_household_member_access() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform public.lock_household(old.household_id);
  if tg_op='DELETE' or new.status<>'active' then
    delete from public.responsibility_access where household_id=old.household_id and item_owner_id=old.user_id;
    update public.responsibility_access set
      selected_member_ids=array_remove(selected_member_ids,old.user_id),
      visibility=case when visibility='selected' and cardinality(array_remove(selected_member_ids,old.user_id))=0 then 'private' else visibility end,
      assignee_id=case when assignee_id=old.user_id then null else assignee_id end
      where household_id=old.household_id and (old.user_id=any(selected_member_ids) or assignee_id=old.user_id);
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger withdraw_household_member_access before delete or update of status on public.household_members
  for each row execute function public.withdraw_household_member_access();

create function public.create_household(p_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare h uuid;
begin
  perform 1 from public.profiles where id=auth.uid() and not deleting for update;
  if not found then raise exception 'account unavailable' using errcode='42501'; end if;
  insert into public.households(name,owner_id) values(p_name,auth.uid()) returning id into h;
  insert into public.household_members(household_id,user_id,role,status) values(h,auth.uid(),'owner','active');
  insert into public.permission_events(household_id,actor_id,target_id,action) values(h,auth.uid(),auth.uid(),'member.joined');
  return h;
end $$;
create function public.rename_household(p_household uuid,p_name text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform public.require_household_owner(p_household);
  update public.households set name=p_name where id=p_household;
end $$;
create function public.create_household_space(p_household uuid,p_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare s uuid;
begin
  perform public.require_household_owner(p_household);
  insert into public.spaces(household_id,name) values(p_household,p_name) returning id into s;
  return s;
end $$;

-- Invitation tokens are generated and hashed inside the database. The plaintext
-- is returned only from an explicit owner RPC and is never persisted or exposed
-- through a table policy. Rotation replaces the hash and increments the version.
create function public.issue_household_invitation(p_household uuid,p_user uuid,p_role text,p_actor uuid,p_expires_at timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  member_row public.household_members;
  invitation_row public.household_invitations;
  token text;
  expiration timestamptz;
  action_name text;
begin
  expiration := coalesce(p_expires_at,now()+interval '7 days');
  if expiration <= now() or expiration > now()+interval '30 days' then
    raise exception 'invalid invitation expiry' using errcode='23514';
  end if;
  if p_user is null or p_role is null or p_role not in ('adult','contributor','child') then
    raise exception 'invalid invitation policy' using errcode='23514';
  end if;
  perform 1 from public.profiles where id=p_user and not deleting;
  if not found then raise exception 'account unavailable' using errcode='23514'; end if;
  select * into member_row from public.household_members
    where household_id=p_household and user_id=p_user for update;
  if member_row.role='owner' or member_row.status='active' or member_row.status='revoked' then
    raise exception 'member cannot be invited' using errcode='42501';
  end if;
  select * into invitation_row from public.household_invitations
    where household_id=p_household and invitee_id=p_user and status in ('pending','expired') for update;
  token := rtrim(replace(replace(encode(extensions.gen_random_bytes(32),'base64'),'+','-'),'/','_'),'=');
  if invitation_row.id is null then
    insert into public.household_members(household_id,user_id,role,status)
      values(p_household,p_user,p_role,'invited')
      on conflict(household_id,user_id) do update set role=excluded.role,status='invited';
    insert into public.household_invitations(household_id,invitee_id,invited_by,role,token_hash,expires_at)
      values(p_household,p_user,p_actor,p_role,encode(extensions.digest(token,'sha256'),'hex'),expiration)
      returning * into invitation_row;
    action_name := 'member.invited';
  else
    update public.household_members set role=p_role,status='invited'
      where household_id=p_household and user_id=p_user;
    update public.household_invitations set
      invited_by=p_actor,role=p_role,status='pending',token_hash=encode(extensions.digest(token,'sha256'),'hex'),
      token_version=token_version+1,expires_at=expiration,created_at=now(),accepted_at=null,revoked_at=null
      where id=invitation_row.id returning * into invitation_row;
    action_name := 'member.invitation_rotated';
  end if;
  insert into public.permission_events(household_id,actor_id,target_id,action,metadata)
    values(p_household,p_actor,p_user,action_name,jsonb_build_object(
      'invitationId',invitation_row.id,'role',p_role,'expiresAt',expiration,'tokenVersion',invitation_row.token_version));
  return jsonb_build_object('invitationId',invitation_row.id,'inviteeId',p_user,'role',p_role,
    'expiresAt',expiration,'token',token,'tokenVersion',invitation_row.token_version);
end $$;

create function public.invite_household_member(p_household uuid,p_user uuid,p_role text,p_expires_at timestamptz default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform public.require_household_owner(p_household);
  return public.issue_household_invitation(p_household,p_user,p_role,auth.uid(),p_expires_at);
end $$;

create function public.rotate_household_invitation(p_invitation uuid,p_expires_at timestamptz default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare invitation_row public.household_invitations;
begin
  select * into invitation_row from public.household_invitations where id=p_invitation;
  if not found or invitation_row.status not in ('pending','expired') then
    raise exception 'invitation unavailable' using errcode='42501';
  end if;
  perform public.require_household_owner(invitation_row.household_id);
  return public.issue_household_invitation(invitation_row.household_id,invitation_row.invitee_id,
    invitation_row.role,auth.uid(),p_expires_at);
end $$;

create function public.accept_household_invitation(p_token text,p_confirmation text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  invitation_row public.household_invitations;
  member_row public.household_members;
  invitation_id uuid;
  token_digest text;
begin
  if p_confirmation is distinct from 'ACCEPT_HOUSEHOLD_INVITATION' then
    raise exception 'confirmation required' using errcode='42501';
  end if;
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'invitation unavailable' using errcode='42501';
  end if;
  token_digest := encode(extensions.digest(p_token,'sha256'),'hex');
  select * into invitation_row from public.household_invitations
    where token_hash=token_digest and status='pending';
  if not found then raise exception 'invitation unavailable' using errcode='42501'; end if;
  invitation_id := invitation_row.id;
  perform public.lock_household(invitation_row.household_id);
  -- Recheck the hash after taking the household lock. A concurrent rotation
  -- must invalidate the old token even when acceptance started first.
  select * into invitation_row from public.household_invitations
    where id=invitation_id and token_hash=token_digest and status='pending' for update;
  if not found then raise exception 'invitation unavailable' using errcode='42501'; end if;
  if invitation_row.invitee_id is distinct from auth.uid() then
    raise exception 'invitation unavailable' using errcode='42501';
  end if;
  if invitation_row.expires_at <= now() then
    update public.household_invitations set status='expired' where id=invitation_row.id;
    insert into public.permission_events(household_id,actor_id,target_id,action,metadata)
      values(invitation_row.household_id,null,invitation_row.invitee_id,'member.invitation_expired',
        jsonb_build_object('invitationId',invitation_row.id,'tokenVersion',invitation_row.token_version));
    raise exception 'invitation unavailable' using errcode='42501';
  end if;
  select * into member_row from public.household_members where household_id=invitation_row.household_id
    and user_id=invitation_row.invitee_id for update;
  if not found or member_row.status<>'invited' or member_row.role<>invitation_row.role then
    raise exception 'invitation unavailable' using errcode='42501';
  end if;
  perform 1 from public.profiles where id=auth.uid() and not deleting;
  if not found then raise exception 'account unavailable' using errcode='42501'; end if;
  update public.household_members set status='active' where household_id=invitation_row.household_id and user_id=auth.uid();
  update public.household_invitations set status='accepted',accepted_at=now() where id=invitation_row.id;
  insert into public.permission_events(household_id,actor_id,target_id,action,metadata)
    values(invitation_row.household_id,auth.uid(),auth.uid(),'member.joined',
      jsonb_build_object('invitationId',invitation_row.id,'role',invitation_row.role,'tokenVersion',invitation_row.token_version));
  return jsonb_build_object('householdId',invitation_row.household_id,'memberId',auth.uid(),'role',invitation_row.role);
end $$;

create function public.revoke_household_member(p_household uuid,p_user uuid,p_confirmation text,p_reason text default null) returns void
language plpgsql security definer set search_path='' as $$
declare
  member_row public.household_members;
  reason text := coalesce(nullif(trim(p_reason),''),'owner revoked member');
begin
  if p_confirmation is distinct from 'REVOKE_HOUSEHOLD_MEMBER' then
    raise exception 'confirmation required' using errcode='42501';
  end if;
  if length(reason)>500 then raise exception 'invalid revocation reason' using errcode='23514'; end if;
  perform public.require_household_owner(p_household);
  if p_user is null or p_user=auth.uid() then raise exception 'invalid member policy' using errcode='23514'; end if;
  select * into member_row from public.household_members where household_id=p_household and user_id=p_user for update;
  if not found or member_row.role='owner' or member_row.status='revoked' then
    raise exception 'member unavailable' using errcode='42501';
  end if;
  update public.household_members set status='revoked' where household_id=p_household and user_id=p_user;
  update public.household_invitations set status='revoked',revoked_at=now()
    where household_id=p_household and invitee_id=p_user and status in ('pending','expired');
  insert into public.permission_events(household_id,actor_id,target_id,action,metadata)
    values(p_household,auth.uid(),p_user,'member.revoked',jsonb_build_object('reason',reason));
end $$;

-- Owners may create pending invitations/revoke, but cannot accept on a target's
-- behalf. Only preserve active status for explicit, audited role changes; target
-- activation is reserved for the token-bound acceptance RPC below.
create function public.set_household_member(p_household uuid,p_user uuid,p_role text,p_status text) returns void
language plpgsql security definer set search_path='' as $$
declare previous public.household_members;
begin
  perform public.require_household_owner(p_household);
  if p_user is null or p_user=auth.uid() or p_role is null or p_role not in ('adult','contributor','child')
    or p_status is null or p_status not in ('invited','active','revoked') then
    raise exception 'invalid member policy' using errcode='23514';
  end if;
  perform 1 from public.profiles where id=p_user and not deleting for update;
  if not found then raise exception 'account unavailable' using errcode='23514'; end if;
  select * into previous from public.household_members where household_id=p_household and user_id=p_user;
  if previous.role='owner' then raise exception 'owner membership immutable' using errcode='23514'; end if;
  if p_status='invited' then
    perform public.issue_household_invitation(p_household,p_user,p_role,auth.uid(),null);
    return;
  end if;
  if p_status='active' and previous.status is distinct from 'active' then
    raise exception 'invitation acceptance unavailable' using errcode='42501';
  end if;
  insert into public.household_members(household_id,user_id,role,status) values(p_household,p_user,p_role,p_status)
    on conflict(household_id,user_id) do update set role=excluded.role,status=excluded.status;
  if p_status='revoked' then
    update public.household_invitations set status='revoked',revoked_at=now()
      where household_id=p_household and invitee_id=p_user and status in ('pending','expired');
  end if;
  insert into public.permission_events(household_id,actor_id,target_id,action) values(p_household,auth.uid(),p_user,
    case when p_status='revoked' then 'member.revoked' when p_status='invited' then 'member.invited'
      else 'member.role_changed' end);
end $$;

create function public.set_item_access(p_item uuid,p_household uuid,p_visibility text,p_selected uuid[] default '{}',p_space uuid default null) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform public.lock_household(p_household);
  if coalesce(public.household_role(p_household),'') not in ('owner','adult') then
    raise exception 'active adult item owner required' using errcode='42501';
  end if;
  perform 1 from public.items i join public.profiles p on p.id=i.user_id
    where i.id=p_item and i.user_id=auth.uid() and not p.deleting for update of i;
  if not found then raise exception 'owned item required' using errcode='42501'; end if;
  insert into public.responsibility_access(item_id,item_owner_id,household_id,visibility,selected_member_ids,space_id)
    values(p_item,auth.uid(),p_household,p_visibility,p_selected,p_space)
    on conflict(item_id) do update set household_id=excluded.household_id,visibility=excluded.visibility,
      selected_member_ids=excluded.selected_member_ids,space_id=excluded.space_id,assignee_id=null;
  insert into public.permission_events(household_id,actor_id,target_id,action) values(p_household,auth.uid(),p_item,'visibility.changed');
end $$;
create function public.assign_household_item(p_item uuid,p_assignee uuid) returns void
language plpgsql security definer set search_path='' as $$
declare h uuid;
begin
  select household_id into h from public.responsibility_access where item_id=p_item;
  perform public.lock_household(h);
  if coalesce(public.household_role(h),'') not in ('owner','adult') or not public.can_read_household_item(p_item) then
    raise exception 'visible item and active adult required' using errcode='42501';
  end if;
  update public.responsibility_access set assignee_id=p_assignee where item_id=p_item and household_id=h;
  if not found then raise exception 'access unavailable' using errcode='42501'; end if;
  insert into public.permission_events(household_id,actor_id,target_id,action) values(h,auth.uid(),p_item,'assignment.changed');
end $$;

do $$ declare t text; begin
  foreach t in array array['households','household_members','household_invitations','spaces','responsibility_access','permission_events'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('grant all on public.%I to service_role',t);
  end loop;
end $$;
create policy member_read on public.households for select to authenticated using (public.household_role(id) is not null);
create policy member_read on public.household_members for select to authenticated using (public.household_role(household_id) is not null);
create policy invitation_owner_read on public.household_invitations for select to authenticated using (public.household_role(household_id)='owner');
create policy member_read on public.spaces for select to authenticated using (public.household_role(household_id) is not null);
create policy visible_access on public.responsibility_access for select to authenticated using (public.can_read_household_item(item_id));
create policy household_item_read on public.items for select to authenticated using (public.can_read_household_item(id));
create policy permission_audit_read on public.permission_events for select to authenticated using (
  public.household_role(household_id) is not null and
  (actor_id=auth.uid() or
   (action like 'member.%' and public.household_role(household_id)='owner') or
   (action in ('visibility.changed','assignment.changed') and public.can_read_household_item(target_id)))
);
-- No additional item writes, document/storage/event/reminder reads, or broad owner policy.
revoke all on function public.household_role(uuid),public.can_read_household_item(uuid),public.lock_household(uuid),
  public.require_household_owner(uuid),public.guard_responsibility_access(),public.withdraw_household_member_access(),public.create_household(text),
  public.rename_household(uuid,text),public.create_household_space(uuid,text),public.set_household_member(uuid,uuid,text,text),
  public.set_item_access(uuid,uuid,text,uuid[],uuid),public.assign_household_item(uuid,uuid),public.issue_household_invitation(uuid,uuid,text,uuid,timestamptz),
  public.invite_household_member(uuid,uuid,text,timestamptz),public.rotate_household_invitation(uuid,timestamptz),
  public.accept_household_invitation(text,text),public.revoke_household_member(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.household_role(uuid),public.can_read_household_item(uuid),public.create_household(text),
  public.rename_household(uuid,text),public.create_household_space(uuid,text),public.set_household_member(uuid,uuid,text,text),
  public.set_item_access(uuid,uuid,text,uuid[],uuid),public.assign_household_item(uuid,uuid),public.invite_household_member(uuid,uuid,text,timestamptz),
  public.rotate_household_invitation(uuid,timestamptz),public.accept_household_invitation(text,text),public.revoke_household_member(uuid,uuid,text,text) to authenticated,service_role;
