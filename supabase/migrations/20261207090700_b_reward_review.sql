create function public.verified_completed_workouts(p_user uuid,p_timezone text)
returns bigint language sql stable set search_path='' as $$
  with events as (
    select e.*,
      min(created_at) over(partition by source_id,type,local_date,recorded_at,payload) as first_arrival,
      row_number() over(partition by source_id order by created_at desc,(type='workout.deleted') desc,recorded_at desc,id desc) as server_order,
      row_number() over(partition by source_id order by recorded_at desc,(type='workout.deleted') desc,created_at desc,id desc) as device_order
    from public.activity_events e where e.user_id=p_user and type in ('workout.saved','workout.deleted')
  )
  select count(*) from events e
  where e.server_order=1 and e.device_order=1 and e.type='workout.saved'
    and e.local_date <= (now() at time zone p_timezone)::date
    and e.local_date between (e.recorded_at at time zone p_timezone)::date-1 and (e.recorded_at at time zone p_timezone)::date
    and e.first_arrival between e.recorded_at and e.recorded_at+interval '72 hours'
    and case when jsonb_typeof(e.payload->'sets_completed')='number' then (e.payload->>'sets_completed')::numeric>=6 else false end
    and not exists(select 1 from events x where x.source_id=e.source_id
      and (x.recorded_at=e.recorded_at or x.created_at=e.created_at)
      and (x.type,x.local_date,x.payload) is distinct from (e.type,e.local_date,e.payload))
    and not exists(select 1 from events x where x.source_id=e.source_id and x.id<>e.id
      and x.created_at between e.first_arrival and e.created_at
      and (x.type,x.local_date,x.payload) is distinct from (e.type,e.local_date,e.payload));
$$;
revoke execute on function public.verified_completed_workouts(uuid,text) from public,anon,authenticated;

create function public.stamp_quest_completion()
returns trigger language plpgsql set search_path='' as $$
begin
  new.completed_at:=clock_timestamp();
  return new;
end;
$$;
revoke execute on function public.stamp_quest_completion() from public,anon,authenticated;
create trigger stamp_quest_completion before update of completed_at on public.user_quests
for each row when (old.completed_at is null and new.completed_at is not null)
execute function public.stamp_quest_completion();

create or replace function public.get_my_quest_streak()
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=auth.uid();
  v_board jsonb;
begin
  if v_user is null then raise insufficient_privilege; end if;
  v_board:=public.rebuild_exp(v_user);
  return v_board||jsonb_build_object('refresh_at',
    ((v_board->>'local_date')::date+1)::timestamp at time zone public.store_timezone(v_user));
end;
$$;

create or replace function public.get_my_achievements()
returns table(achievement text,earned_at timestamptz) language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=auth.uid();
  v_sessions bigint;
  v_rank jsonb;
begin
  if v_user is null then raise insufficient_privilege; end if;
  v_rank:=public.get_my_rank();
  perform public.rebuild_exp(v_user);
  v_sessions:=public.verified_completed_workouts(v_user,public.store_timezone(v_user));
  insert into public.user_achievements(user_id,achievement)
  select v_user,a.key from (values
    ('first_session',v_sessions>=1), ('sessions_100',v_sessions>=100),
    ('food_30',(select count(*)>=30 from public.protein_ledger where user_id=v_user and reason='food_day')),
    ('triple_gold',(select count(*)=3 from jsonb_array_elements(v_rank->'lifts') l
      where l#>>'{active,tier}' in ('Gold','Platinum','Diamond','Elite')) and not exists (
      select 1 from public.activity_events e where e.user_id=v_user and e.type in ('workout.saved','workout.deleted')
        and not exists(select 1 from public.rank_event_log r where r.event_id=e.id and r.status='processed')
    ))
  ) a(key,earned) where a.earned
  union all
  select v_user,'streak_'||reward_key from public.protein_ledger
  where user_id=v_user and reason='streak' and reward_key in ('7','30','100')
  on conflict on constraint user_achievements_pkey do nothing;
  return query select a.achievement,a.earned_at from public.user_achievements a where a.user_id=v_user order by a.achievement;
end;
$$;

create or replace function public.skill_record_days(p_user uuid, p_timezone text)
returns table(local_date date) language sql stable set search_path = '' as $$
  with recursive ordered as (
    select r.lift,r.e1rm_kg,r.confirmed_at,coalesce(history.accepted_at,l.processed_at) as processed_at,
      row_number() over(partition by r.lift order by r.achieved_at,r.event_created_at,
        r.source_id,r.e1rm_kg desc,r.weight_kg desc,r.reps desc) as n
    from public.lift_records r join public.rank_event_log l on l.event_id=r.event_id
    left join lateral (
      select min(log.processed_at) as accepted_at
      from public.activity_events e join public.rank_event_log log on log.event_id=e.id and log.status='processed'
      where e.user_id=r.user_id and e.source_id=r.source_id and e.type='workout.saved'
        and e.local_date=(r.achieved_at at time zone 'UTC')::date
        and e.payload @> jsonb_build_object('bodyweight_kg',r.bodyweight_kg,'lifts',jsonb_build_array(
          jsonb_build_object('lift',r.lift,'weight_kg',r.weight_kg,'reps',r.reps)))
        and not exists(select 1 from public.activity_events d
          where d.user_id=e.user_id and d.source_id=e.source_id and d.type='workout.deleted'
            and d.recorded_at>=e.recorded_at and d.created_at>=e.created_at)
    ) history on true
    where r.user_id=p_user and l.status='processed'
  ), records as (
    select lift,n,e1rm_kg as best,coalesce(confirmed_at,processed_at) as accepted_at from ordered where n=1
    union all
    select o.lift,o.n,case when a.accepted then o.e1rm_kg else r.best end,
      case when a.accepted then coalesce(o.confirmed_at,o.processed_at) end
    from records r join ordered o on o.lift=r.lift and o.n=r.n+1
    cross join lateral (select o.e1rm_kg>r.best and
      (o.confirmed_at is not null or o.e1rm_kg<=r.best*1.2) as accepted) a
  )
  select distinct (accepted_at at time zone p_timezone)::date from records
  where public.skill_had_node(p_user,'strength',3,accepted_at);
$$;
