create function public.valid_timezone(p_zone text) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from pg_catalog.pg_timezone_names where name=p_zone);
$$;

-- UTC minute search implements gap-forward and overlap-earlier independently of
-- Postgres's default AT TIME ZONE ambiguity selection. Minute-granularity preferences.
create function public.resolve_wall_time(p_wall timestamp,p_zone text) returns timestamptz
language plpgsql stable set search_path='' as $$
declare result timestamptz;
begin
  if not public.valid_timezone(p_zone) then raise exception 'invalid timezone'; end if;
  select min(t) into result from generate_series(
    (p_wall at time zone 'UTC') - interval '18 hours',
    (p_wall at time zone 'UTC') + interval '42 hours',interval '1 minute') t
    where t at time zone p_zone = p_wall;
  if result is null then
    select t into result from generate_series(
      (p_wall at time zone 'UTC') - interval '18 hours',
      (p_wall at time zone 'UTC') + interval '42 hours',interval '1 minute') t
      where t at time zone p_zone >= p_wall
      order by t at time zone p_zone,t limit 1;
  end if;
  if result is null then raise exception 'wall time unsupported'; end if;
  return result;
end $$;

create function public.advance_date(p_date date,p_months integer,p_anchor integer) returns date
language plpgsql immutable set search_path='' as $$
declare first_day date; last_day date;
begin
  if p_date is null or p_months is null or p_months < 1 or p_months > 120 or p_anchor is null or p_anchor not between 1 and 31 then raise exception 'invalid recurrence'; end if;
  first_day := (date_trunc('month',p_date::timestamp) + make_interval(months=>p_months))::date;
  last_day := (first_day + interval '1 month - 1 day')::date;
  return first_day + least(p_anchor,extract(day from last_day)::integer)-1;
end $$;

create function public.replace_reminders(p_item uuid) returns void language plpgsql security definer set search_path='' as $$
declare i public.items; p public.profiles; off integer; wall timestamp; minute integer; scheduled timestamptz; actual_wall timestamp; attempts integer;
begin
  select * into i from public.items where id=p_item;
  if not found then return; end if;
  select * into p from public.profiles where id=i.user_id;
  -- Retain already claimed delivery evidence; supersede rather than erase it.
  update public.reminders set state='superseded' where item_id=i.id and state='pending';
  if i.status<>'active' or i.expires_at is null or p.deleting or cardinality(i.reminder_offsets)=0 then return; end if;
  foreach off in array (i.reminder_offsets || array[-1,-7]) loop
    minute := p.reminder_minute;
    wall := (i.expires_at-off)::timestamp + make_interval(mins=>minute);
    if p.quiet_start<>p.quiet_end then
      if p.quiet_start<p.quiet_end and minute>=p.quiet_start and minute<p.quiet_end then
        wall := (i.expires_at-off)::timestamp + make_interval(mins=>p.quiet_end);
      elsif p.quiet_start>p.quiet_end and (minute>=p.quiet_start or minute<p.quiet_end) then
        wall := (i.expires_at-off + case when minute>=p.quiet_start then 1 else 0 end)::timestamp + make_interval(mins=>p.quiet_end);
      end if;
    end if;
    attempts:=0;
    loop
      scheduled:=public.resolve_wall_time(wall,i.timezone);
      actual_wall:=scheduled at time zone i.timezone;
      minute:=extract(hour from actual_wall)::integer*60+extract(minute from actual_wall)::integer;
      if p.quiet_start<>p.quiet_end and (
        (p.quiet_start<p.quiet_end and minute>=p.quiet_start and minute<p.quiet_end) or
        (p.quiet_start>p.quiet_end and (minute>=p.quiet_start or minute<p.quiet_end))) then
        wall:=actual_wall::date::timestamp + make_interval(mins=>p.quiet_end)
          + case when p.quiet_start>p.quiet_end and minute>=p.quiet_start then interval '1 day' else interval '0 days' end;
        attempts:=attempts+1;
        if attempts>3 then raise exception 'quiet hours transition unsupported'; end if;
      else exit; end if;
    end loop;
    if scheduled<=now() then continue; end if;
    if off>=0 and (scheduled at time zone i.timezone)::date>i.expires_at then continue; end if;
    if off<0 and (scheduled at time zone i.timezone)::date>i.expires_at+7 then continue; end if;
    insert into public.reminders(user_id,item_id,expiry_date,offset_days,scheduled_at)
      values(i.user_id,i.id,i.expires_at,off,scheduled)
      on conflict(item_id,expiry_date,offset_days) do update set scheduled_at=excluded.scheduled_at,state='pending'
      where public.reminders.state='superseded' and not exists(select 1 from public.digest_reminders dr where dr.reminder_id=public.reminders.id);
  end loop;
end $$;

create function public.guard_item() returns trigger language plpgsql security definer set search_path='' as $$
declare cap integer; n integer;
begin
  if not public.valid_timezone(new.timezone) then raise exception 'invalid timezone'; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,0));
  perform 1 from public.profiles where id=new.user_id and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  if tg_op='UPDATE' and (new.user_id<>old.user_id or new.id<>old.id) then raise exception 'immutable identity'; end if;
  if tg_op='INSERT' or (tg_op='UPDATE' and old.status not in ('active','incomplete') and new.status in ('active','incomplete')) then
    select case when tier='plus' and (valid_until is null or valid_until>now()) then 500 else 10 end into cap from public.subscriptions where user_id=new.user_id;
    select count(*) into n from public.items where user_id=new.user_id and status in ('active','incomplete');
    if new.status in ('active','incomplete') and n>=coalesce(cap,10) then raise exception 'item quota exceeded' using errcode='P0001'; end if;
  end if;
  new.updated_at:=now();
  return new;
end $$;
create trigger guard_item before insert or update on public.items for each row execute function public.guard_item();

create function public.on_item_write() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.item_events(user_id,item_id,type,previous_date,next_date)
  values(new.user_id,new.id,case when tg_op='INSERT' then 'created' when new.status='dismissed' then 'dismissed' else 'updated' end,
    case when tg_op='UPDATE' then old.expires_at else null end,new.expires_at);
  perform public.replace_reminders(new.id);
  return new;
end $$;
create trigger on_item_write after insert or update on public.items for each row execute function public.on_item_write();

create function public.renew_item(p_item_id uuid,p_replacement_date date default null,p_close boolean default false) returns public.items
language plpgsql security definer set search_path='' as $$
declare i public.items; previous date; next_date date; today date; months integer;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  select * into i from public.items where id=p_item_id and user_id=auth.uid() for update;
  if not found then raise exception 'item not found'; end if;
  if i.expires_at is null then raise exception 'date required'; end if;
  previous:=i.expires_at;
  today:=(now() at time zone i.timezone)::date;
  if p_close then
    if p_replacement_date is not null then raise exception 'closure cannot have replacement'; end if;
    update public.items set status='dismissed' where id=i.id returning * into i;
  else
    months:=case i.renewal_cycle when 'monthly' then 1 when 'quarterly' then 3 when 'annual' then 12 when 'biennial' then 24 when 'custom' then i.cycle_months else null end;
    if months is null then
      if p_replacement_date is null or p_replacement_date<=today then raise exception 'future replacement date required'; end if;
      next_date:=p_replacement_date;
    else
      if p_replacement_date is not null then raise exception 'recurring replacement not allowed'; end if;
      next_date:=public.advance_date(i.expires_at,months,i.anchor_day);
      while next_date<=today loop next_date:=public.advance_date(next_date,months,i.anchor_day); end loop;
    end if;
    update public.items set expires_at=next_date,status='active',anchor_day=case when months is null then extract(day from next_date)::integer else anchor_day end where id=i.id returning * into i;
    insert into public.item_events(user_id,item_id,type,previous_date,next_date) values(i.user_id,i.id,'renewed',previous,next_date);
  end if;
  return i;
end $$;

create function public.update_reminder_preferences(p_timezone text,p_minute integer,p_quiet_start integer,p_quiet_end integer,p_confirm_timezone boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare p public.profiles; item_id uuid;
begin
  select * into p from public.profiles where id=auth.uid() and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  if not public.valid_timezone(p_timezone) or p_minute not between 0 and 1439 or p_quiet_start not between 0 and 1439 or p_quiet_end not between 0 and 1439 or p_minute is null or p_quiet_start is null or p_quiet_end is null then raise exception 'invalid preferences'; end if;
  if p_timezone<>p.timezone and not p_confirm_timezone then raise exception 'timezone confirmation required'; end if;
  update public.profiles set timezone=p_timezone,reminder_minute=p_minute,quiet_start=p_quiet_start,quiet_end=p_quiet_end where id=p.id;
  -- Confirmed timezone change reschedules item wall times, never expiry calendar dates.
  if p_timezone<>p.timezone then update public.items set timezone=p_timezone where user_id=p.id;
  else for item_id in select id from public.items where user_id=p.id loop perform public.replace_reminders(item_id); end loop; end if;
end $$;

create function public.consume_quota(p_user uuid,p_kind text) returns integer language plpgsql security definer set search_path='' as $$
declare cap integer; n integer; period_start date:=(date_trunc('month',now() at time zone 'UTC'))::date;
begin
  if p_kind not in ('extraction','inbound') then raise exception 'invalid quota'; end if;
  perform 1 from public.profiles where id=p_user and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  select case when tier='plus' and (valid_until is null or valid_until>now()) then 200 else 15 end into cap from public.subscriptions where user_id=p_user;
  insert into public.usage(user_id,period,kind,count) values(p_user,period_start,p_kind,1)
  on conflict(user_id,period,kind) do update set count=public.usage.count+1 where public.usage.count<coalesce(cap,15)
  returning count into n;
  if n is null then raise exception 'quota exceeded'; end if;
  return n;
end $$;

-- Default function execution is PUBLIC in Postgres. Explicitly revoke all.
revoke all on all functions in schema public from public,anon,authenticated;
grant execute on function public.renew_item(uuid,date,boolean),public.update_reminder_preferences(text,integer,integer,integer,boolean) to authenticated;
grant execute on all functions in schema public to service_role;
