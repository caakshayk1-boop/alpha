-- Snooze server reminder rows, not expiry dates. No provider delivery is implied.
alter table public.item_events drop constraint item_events_type_check;
alter table public.item_events add constraint item_events_type_check check (type in ('created','updated','renewed','dismissed','snoozed'));

create function public.snooze_item(p_item_id uuid,p_days integer default 7) returns void
language plpgsql security definer set search_path='' as $$
declare i public.items; p public.profiles; target date; wall timestamp; fire timestamptz;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if p_days is null or p_days not between 1 and 30 then raise exception 'invalid snooze duration'; end if;
  select * into i from public.items where id=p_item_id and user_id=auth.uid() for update;
  if not found or i.status<>'active' then raise exception 'active item required'; end if;
  select * into p from public.profiles where id=i.user_id and not deleting for update;
  if not found then raise exception 'account unavailable'; end if;
  target:=(now() at time zone i.timezone)::date+p_days;
  wall:=target::timestamp+make_interval(mins=>p.reminder_minute);
  if p.quiet_start<>p.quiet_end and (
    (p.quiet_start<p.quiet_end and p.reminder_minute>=p.quiet_start and p.reminder_minute<p.quiet_end) or
    (p.quiet_start>p.quiet_end and (p.reminder_minute>=p.quiet_start or p.reminder_minute<p.quiet_end))) then
    wall:=target::timestamp+make_interval(mins=>p.quiet_end)
      +case when p.quiet_start>p.quiet_end and p.reminder_minute>=p.quiet_start then interval '1 day' else interval '0 days' end;
  end if;
  fire:=public.resolve_wall_time(wall,i.timezone);
  update public.reminders r set scheduled_at=greatest(r.scheduled_at,fire)
  where r.item_id=i.id and r.state='pending' and not exists(select 1 from public.digest_reminders dr where dr.reminder_id=r.id);
  insert into public.item_events(user_id,item_id,type,previous_date,next_date) values(i.user_id,i.id,'snoozed',i.expires_at,i.expires_at);
end $$;
revoke all on function public.snooze_item(uuid,integer) from public,anon,authenticated;
grant execute on function public.snooze_item(uuid,integer) to authenticated,service_role;
