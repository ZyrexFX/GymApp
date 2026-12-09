create table public.skill_unlocks (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  path text not null check (path in ('strength','endurance','nutrition','discipline')),
  node integer not null check (node between 1 and 5),
  cost integer generated always as (case node when 1 then 1 when 2 then 1 when 5 then 3 else 2 end) stored,
  unlocked_at timestamptz not null,
  reset_at timestamptz check (reset_at >= unlocked_at)
);
create index skill_unlocks_history on public.skill_unlocks(user_id, unlocked_at);
create unique index skill_unlocks_active on public.skill_unlocks(user_id,path,node) where reset_at is null;
alter table public.skill_unlocks enable row level security;
revoke all on public.skill_unlocks from public, anon, authenticated;

create function public.skill_bonus_percent(p_user uuid, p_path text, p_at timestamptz)
returns integer language sql stable set search_path = '' as $$
  select coalesce(sum(case node when 1 then 5 when 2 then 5 when 4 then 10 else 0 end),0)::integer
  from public.skill_unlocks where user_id=p_user and path=p_path and unlocked_at<=p_at
    and (reset_at is null or reset_at>p_at);
$$;

create function public.skill_had_node(p_user uuid, p_path text, p_node integer, p_at timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select exists(select 1 from public.skill_unlocks where user_id=p_user and path=p_path and node=p_node
    and unlocked_at<=p_at and (reset_at is null or reset_at>p_at));
$$;

revoke execute on function public.skill_bonus_percent(uuid,text,timestamptz),
  public.skill_had_node(uuid,text,integer,timestamptz) from public,anon,authenticated;

create function public.skill_record_days(p_user uuid, p_timezone text)
returns table(local_date date) language sql stable set search_path = '' as $$
  -- Follow rank's accepted running maximum; a pending jump is not a record.
  with recursive ordered as (
    select r.lift, r.e1rm_kg, r.confirmed_at, l.processed_at,
      row_number() over(partition by r.lift order by r.achieved_at,r.event_created_at,
        r.source_id,r.e1rm_kg desc,r.weight_kg desc,r.reps desc) as n
    from public.lift_records r join public.rank_event_log l on l.event_id=r.event_id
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
revoke execute on function public.skill_record_days(uuid,text) from public,anon,authenticated;

create function public.get_my_skill_tree()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_rewards jsonb;
  v_earned integer;
  v_spent integer;
  v_unlocks jsonb;
begin
  if v_user is null then raise insufficient_privilege; end if;
  v_rewards := public.rebuild_exp(v_user);
  v_earned := (v_rewards->>'skill_points_earned')::integer;
  select coalesce(sum(cost),0), coalesce(jsonb_agg(jsonb_build_object('path',path,'node',node)
    order by path,node),'[]'::jsonb) into v_spent,v_unlocks
  from public.skill_unlocks where user_id=v_user and reset_at is null;
  return jsonb_build_object('points_earned',v_earned,'points_available',v_earned-v_spent,
    'protein_balance',v_rewards->'protein_balance','unlocks',v_unlocks);
end;
$$;

create function public.unlock_skill_node(p_path text, p_node integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_state jsonb;
  v_cost integer;
begin
  if v_user is null then raise insufficient_privilege; end if;
  if p_path is null or p_path not in ('strength','endurance','nutrition','discipline') or
    p_node is null or p_node not between 1 and 5 then return 'invalid_node'; end if;
  v_state := public.get_my_skill_tree();
  if exists (select 1 from public.skill_unlocks where user_id=v_user and path=p_path and node=p_node and reset_at is null)
    then return 'already_unlocked'; end if;
  if p_node > 1 and not exists (select 1 from public.skill_unlocks
    where user_id=v_user and path=p_path and node=p_node-1 and reset_at is null) then return 'prerequisite'; end if;
  v_cost := (array[1,1,2,2,3])[p_node];
  if (v_state->>'points_available')::integer < v_cost then return 'insufficient_points'; end if;
  insert into public.skill_unlocks(user_id,path,node,unlocked_at) values(v_user,p_path,p_node,clock_timestamp());
  return 'unlocked';
end;
$$;

create function public.reset_skill_tree(p_request_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_state jsonb;
  v_reset_at timestamptz;
begin
  if v_user is null then raise insufficient_privilege; end if;
  if p_request_id is null then return 'invalid_request'; end if;
  perform pg_advisory_xact_lock(hashtextextended('gymapp.exp:' || v_user::text, 0));
  if exists (select 1 from public.protein_ledger where user_id=v_user and reason='skill_tree_reset'
    and reward_key=p_request_id::text) then return 'already_reset'; end if;
  v_state := public.get_my_skill_tree();
  if v_state->'unlocks' = '[]'::jsonb then return 'nothing_to_reset'; end if;
  if (v_state->>'protein_balance')::bigint < 500 then return 'insufficient_balance'; end if;
  insert into public.protein_ledger(user_id,reason,reward_key,amount)
  values(v_user,'skill_tree_reset',p_request_id::text,-500);
  v_reset_at := clock_timestamp();
  update public.skill_unlocks set reset_at=v_reset_at where user_id=v_user and reset_at is null;
  return 'reset';
end;
$$;

revoke execute on function public.get_my_skill_tree(),public.unlock_skill_node(text,integer),
  public.reset_skill_tree(uuid) from public,anon;
grant execute on function public.get_my_skill_tree(),public.unlock_skill_node(text,integer),
  public.reset_skill_tree(uuid) to authenticated;

alter table public.exp_ledger drop constraint exp_ledger_cardio_exp_check,
  add check (cardio_exp between 0 and 120), add column skill_exp integer not null default 0 check (skill_exp>=0);

create or replace function public.rebuild_exp(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_timezone text;
  v_today date;
  v_total bigint;
  v_verified_total bigint;
  v_current integer;
  v_highest integer;
  v_verified integer;
  v_protein bigint;
  v_quest_exp bigint;
  v_streak_exp bigint;
  v_streak integer;
  v_quests jsonb;
begin
  -- The lock covers the event snapshot, ledger replacement and permanent grants.
  perform pg_advisory_xact_lock(hashtextextended('gymapp.exp:' || p_user_id::text, 0));

  select coalesce(t.name, 'UTC') into strict v_timezone
  from public.profiles p left join pg_timezone_names t on t.name = p.timezone
  where p.id = p_user_id;
  v_today := (now() at time zone v_timezone)::date;

  -- ponytail: replay account history on demand; add an EXP-only dirty-day projection if logs grow.
  delete from public.exp_ledger where user_id = p_user_id;

  insert into public.user_quests (user_id, local_date, category, quest_key)
  values (p_user_id, v_today, 'activity', 'activity_sets'),
    (p_user_id, v_today, 'nutrition', 'nutrition_meals'),
    (p_user_id, v_today, 'light', case when (hashtextextended(p_user_id::text || v_today::text, 1) & 1) = 0
      then 'light_weigh_in' else 'light_cardio' end)
  on conflict do nothing;

  with source_events as (
    select e.*, split_part(e.type, '.', 1) as family,
      min(created_at) over (partition by type, source_id, local_date, recorded_at, payload) as first_arrival
    from public.activity_events e
    where e.user_id = p_user_id and e.type in (
      'workout.saved', 'workout.deleted', 'cardio.saved', 'cardio.deleted', 'food_day.updated', 'weight.logged'
    )
  ), bounded as (
    select *,
      max(recorded_at) filter (where type like '%.deleted') over (partition by family, source_id) as last_device_delete,
      max(created_at) filter (where type like '%.deleted') over (partition by family, source_id) as last_server_delete
    from source_events
  ), ordered as (
    select *,
      row_number() over (partition by family, source_id order by
        created_at desc, (type like '%.deleted') desc, recorded_at desc, id desc) as server_order,
      first_value(id) over (partition by family, source_id order by
        recorded_at desc, (type like '%.deleted') desc, created_at desc, id desc) as device_head
    from bounded o
    where type like '%.deleted' or last_server_delete is null or (
      created_at > last_server_delete and recorded_at > last_device_delete
      and not exists (
        select 1 from source_events earlier
        where earlier.family = o.family and earlier.source_id = o.source_id
          and earlier.created_at <= o.last_server_delete
          and (earlier.type, earlier.local_date, earlier.recorded_at, earlier.payload)
            = (o.type, o.local_date, o.recorded_at, o.payload)
      )
    )
  ), effective as (
    select o.*,
      id = device_head and not exists (
        -- A repeated old state after an intervening edit can be either a retry or a real revert.
        select 1 from source_events earlier
        where earlier.family = o.family and earlier.source_id = o.source_id
          and (earlier.type, earlier.local_date, earlier.recorded_at, earlier.payload)
            = (o.type, o.local_date, o.recorded_at, o.payload)
          and earlier.created_at < o.created_at
          and exists (
            select 1 from source_events middle
            where middle.family = o.family and middle.source_id = o.source_id
              and middle.created_at between earlier.created_at and o.created_at
              and (middle.type, middle.local_date, middle.payload)
                is distinct from (o.type, o.local_date, o.payload)
          )
       ) and not exists (
         -- UUID tie-breaks select a projection, but do not authorize rewards.
         select 1 from ordered other where other.family = o.family and other.source_id = o.source_id
           and (other.created_at = o.created_at or other.recorded_at = o.recorded_at)
           and (other.type, other.local_date, other.payload) is distinct from (o.type, o.local_date, o.payload)
       ) as eligible,
      case when type = 'workout.saved' and jsonb_typeof(payload->'sets_completed') = 'number'
        then greatest(0, least(20, trunc((payload->>'sets_completed')::numeric)))::int else 0 end as sets,
      case when type = 'cardio.saved' and jsonb_typeof(payload->'minutes') = 'number'
         then greatest(0, least(40, trunc((payload->>'minutes')::numeric)))::int else 0 end as minutes,
      case when type = 'food_day.updated' and source_id = local_date::text
        and jsonb_typeof(payload->'entry_count') = 'number' and jsonb_typeof(payload->'meal_slots') = 'number'
        then (payload->>'entry_count')::numeric >= 3 and (payload->>'meal_slots')::numeric >= 2
        else false end as food_complete
    from ordered o
    where server_order = 1 and type not like '%.deleted'
      and local_date <= v_today
  ), timed as (
    select * from effective
    where local_date between (recorded_at at time zone v_timezone)::date - 1
      and (recorded_at at time zone v_timezone)::date
      and first_arrival between recorded_at and recorded_at + interval '72 hours'
      and eligible
  ), game_days as (
    select local_date,
      bool_or(sets >= 6 or food_complete) or sum(minutes) >= 20 as active,
      bool_or(sets >= 12) or sum(minutes) >= 20 as activity_quest,
      sum(minutes) >= 10 as cardio_quest,
      bool_or(case when type = 'food_day.updated' and source_id = local_date::text
        and jsonb_typeof(payload->'meal_slots') = 'number'
        then (payload->>'meal_slots')::numeric >= 3 else false end) as meal_quest,
      bool_or(case when type = 'weight.logged' and jsonb_typeof(payload->'weight_kg') = 'number'
        then (payload->>'weight_kg')::numeric between 20 and 500 else false end) as weight_quest
    from timed group by local_date
  ), completed as (
    update public.user_quests q set completed_at = now()
    from game_days d
    where q.user_id = p_user_id and q.local_date = d.local_date and q.completed_at is null
      and case q.quest_key when 'activity_sets' then d.activity_quest
        when 'nutrition_meals' then d.meal_quest when 'light_cardio' then d.cardio_quest
        when 'light_weigh_in' then d.weight_quest else false end
    returning q.local_date, q.category, q.exp_reward, q.protein_reward, q.completed_at
  ), quest_daily as (
    select local_date, sum(exp_reward)::int as quest_exp,
      sum(exp_reward * public.skill_bonus_percent(p_user_id,'discipline',completed_at) / 100)::int as bonus from (
      select local_date, exp_reward, completed_at from completed
      union all
      select local_date, exp_reward, completed_at from public.user_quests
      where user_id = p_user_id and completed_at is not null
    ) q group by local_date
  ), gaps as (
    select local_date, local_date - lag(local_date) over (order by local_date) > 4 as new_run
    from game_days where active
  ), runs as (
    select count(*)::int as length, max(local_date) as last_day
    from (select local_date, count(*) filter (where new_run) over (order by local_date) as island from gaps) g
    group by island
  ), attributed as (
    select e.*, case when e.eligible then (
      select min(s.recorded_at) from ordered s
      where s.family=e.family and s.source_id=e.source_id and s.type not like '%.deleted'
        and s.local_date between (s.recorded_at at time zone v_timezone)::date-1
                             and (s.recorded_at at time zone v_timezone)::date
        and s.first_arrival between s.recorded_at and s.recorded_at+interval '72 hours'
        and not exists (select 1 from ordered x where x.family=s.family and x.source_id=s.source_id
          and (x.recorded_at=s.recorded_at or x.created_at=s.created_at)
          and (x.type,x.local_date,x.payload) is distinct from (s.type,s.local_date,s.payload))
    ) end as skill_at
    from effective e
  ), spendable as (
    select a.*, verified,
      public.skill_had_node(p_user_id,'endurance',3,skill_at) as extended
    from attributed a cross join (values(false),(true)) v(verified)
    where not verified or eligible
  ), capped as (
    select *,
      greatest(0,least(sets,20-coalesce(sum(sets) over prior,0)))::int * 5 as set_exp,
      case when sets>=6 and count(*) filter(where sets>=6) over prior=0 then 50 else 0 end as session_exp,
      greatest(0,least(minutes,(case when extended then 40 else 30 end)-coalesce(sum(
        case when extended then minutes else least(minutes,30) end) over prior,0)))::int * 3 as minute_exp,
      case when food_complete then 30 else 0 end as meal_exp
    from spendable
    window prior as (partition by local_date,verified order by coalesce(skill_at,recorded_at), family, source_id
      rows between unbounded preceding and 1 preceding)
  ), skill_daily as (
    select local_date,verified,sum(set_exp+session_exp)::int as workout_exp,
      sum(minute_exp)::int as cardio_exp,sum(meal_exp)::int as food_exp,
      sum((set_exp+session_exp) * public.skill_bonus_percent(p_user_id,'strength',skill_at) / 100
        + minute_exp * public.skill_bonus_percent(p_user_id,'endurance',skill_at) / 100
        + meal_exp * public.skill_bonus_percent(p_user_id,'nutrition',skill_at) / 100)::int as bonus,
      bool_or(sets>=6) as workout_protein, bool_or(food_complete) as food_protein,
      bool_or(food_complete and public.skill_had_node(p_user_id,'nutrition',3,skill_at)) as food_skill_protein
    from capped group by local_date,verified
  ), daily as (
    select a.*,coalesce(v.workout_exp+v.cardio_exp+v.food_exp+v.bonus,0) as verified_exp,
      v.workout_protein as verified_workout_protein, v.food_protein as verified_food_protein,
      v.food_skill_protein as verified_food_skill_protein
    from skill_daily a left join skill_daily v on v.local_date=a.local_date and v.verified
    where not a.verified
  ), streak_bonus as (
    select g.local_date,30 * public.skill_bonus_percent(p_user_id,'discipline',min(a.skill_at)) / 100 as bonus
    from gaps g join timed t using(local_date) join attributed a on a.id=t.id
    where a.sets>=6 or a.food_complete or a.minutes>0
    group by g.local_date
  ), totals as (
    select local_date, coalesce(workout_exp, 0) as workout_exp, coalesce(cardio_exp, 0) as cardio_exp,
      coalesce(food_exp, 0) as food_exp, coalesce(quest_exp, 0) as quest_exp,
      case when g.local_date is null then 0 else 30 end as streak_exp, coalesce(verified_exp, 0) as verified_exp,
      coalesce(daily.bonus,0) as source_bonus, coalesce(quest_daily.bonus,0)+coalesce(streak_bonus.bonus,0)
        + case when records.local_date is null then 0 else 20 end as game_bonus
    from daily full join quest_daily using (local_date) full join gaps g using (local_date)
    left join streak_bonus using(local_date)
    full join public.skill_record_days(p_user_id,v_timezone) records using(local_date)
  ), projected as (
    insert into public.exp_ledger (user_id, local_date, workout_exp, cardio_exp, food_exp, quest_exp, streak_exp,skill_exp)
    select p_user_id, local_date, workout_exp, cardio_exp, food_exp, quest_exp, streak_exp,source_bonus+game_bonus from totals
    where workout_exp + cardio_exp + food_exp + quest_exp + streak_exp + source_bonus + game_bonus > 0
  ), permanent as (
    insert into public.protein_ledger (user_id, reason, reward_key, amount)
    select p_user_id, 'quest', local_date::text || ':' || category, protein_reward from completed
    union all
    select p_user_id, 'streak', milestone::text, amount from (values (7,50),(30,200),(100,500)) m(milestone,amount)
    where milestone <= (select max(length) from runs)
    on conflict do nothing
  ), credited as (
    insert into public.protein_ledger (user_id, reason, reward_key, amount)
    select p_user_id, reward.reason, d.local_date::text, reward.amount
    from daily d cross join lateral (values
      ('workout_day', 15, d.verified_workout_protein), ('food_day', 10, d.verified_food_protein),
      ('skill_food_day',5,d.verified_food_skill_protein)
    ) as reward(reason, amount, earned)
    where reward.earned
    on conflict do nothing
  )
  select coalesce(sum(workout_exp + cardio_exp + food_exp + quest_exp + streak_exp + source_bonus + game_bonus), 0),
    coalesce(sum(verified_exp + quest_exp + streak_exp + game_bonus), 0), coalesce(sum(quest_exp), 0),
    coalesce(sum(streak_exp), 0), coalesce((select length from runs where last_day >= v_today - 4
      order by last_day desc limit 1), 0)
  into v_total, v_verified_total, v_quest_exp, v_streak_exp, v_streak from totals;

  v_current := public.level_for_exp(v_total);
  v_verified := public.level_for_exp(v_verified_total);
  insert into public.exp_level_state (user_id, highest_level) values (p_user_id, v_verified)
  on conflict (user_id) do update set highest_level = greatest(exp_level_state.highest_level, excluded.highest_level)
  returning highest_level into v_highest;

  insert into public.protein_ledger (user_id, reason, reward_key, amount)
  select p_user_id, 'level', level::text, 50 from generate_series(2, v_highest) as level
  on conflict do nothing;

  select coalesce(sum(amount), 0) into v_protein from public.protein_ledger where user_id = p_user_id;
  select jsonb_agg(jsonb_build_object('category', category, 'key', quest_key, 'completed', completed_at is not null)
    order by category) into v_quests from public.user_quests where user_id = p_user_id and local_date = v_today;
  return jsonb_build_object('total_exp', v_total, 'current_level', v_current,
    'highest_level', v_highest, 'skill_points_earned', v_highest / 3, 'protein_balance', v_protein,
    'local_date', v_today, 'quest_exp', v_quest_exp, 'streak_exp', v_streak_exp,
    'current_streak', v_streak, 'quests', v_quests,
    'completed_quests', jsonb_array_length(jsonb_path_query_array(v_quests, '$[*] ? (@.completed == true)')));
end;
$$;

alter table public.store_quest_rerolls alter column offer_id drop not null;

create function public.reroll_skill_quest(p_local_date date)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_reward jsonb;
begin
  if v_user is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended('gymapp.exp:' || v_user::text,0));
  if p_local_date is distinct from (clock_timestamp() at time zone public.store_timezone(v_user))::date then
    return 'expired';
  end if;
  if not public.skill_had_node(v_user,'discipline',3,clock_timestamp()) then return 'locked'; end if;
  if exists(select 1 from public.store_quest_rerolls where user_id=v_user and local_date=p_local_date) then
    return 'already_rerolled';
  end if;
  v_reward := public.rebuild_exp(v_user);
  if p_local_date is distinct from (clock_timestamp() at time zone public.store_timezone(v_user))::date then
    return 'expired';
  end if;
  if p_local_date is distinct from (v_reward->>'local_date')::date then raise serialization_failure; end if;
  update public.user_quests
  set quest_key=case quest_key when 'light_weigh_in' then 'light_cardio' else 'light_weigh_in' end
  where user_id=v_user and local_date=p_local_date and category='light' and completed_at is null
    and quest_key in ('light_weigh_in','light_cardio');
  if not found then return 'no_alternative'; end if;
  insert into public.store_quest_rerolls(user_id,local_date) values(v_user,p_local_date);
  perform public.rebuild_exp(v_user);
  return 'rerolled';
end;
$$;
revoke execute on function public.reroll_skill_quest(date) from public,anon;
grant execute on function public.reroll_skill_quest(date) to authenticated;
