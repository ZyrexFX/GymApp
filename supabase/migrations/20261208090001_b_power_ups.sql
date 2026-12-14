create table public.store_power_ups (
  offer_id uuid primary key references public.store_inventory(offer_id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  activated_at timestamptz not null,
  expires_at timestamptz,
  multiplier numeric,
  extra_days integer,
  shield_gap daterange,
  check ((multiplier is not null and multiplier in (1.25,1.5,2) and expires_at = activated_at+interval '24 hours'
            and expires_at is not null and extra_days is null and shield_gap is null)
      or (extra_days is not null and extra_days between 1 and 3 and expires_at is null and multiplier is null))
);
create index store_power_ups_account on public.store_power_ups(user_id,activated_at);
create unique index store_power_ups_one_shield on public.store_power_ups(user_id)
where extra_days is not null and shield_gap is null;
alter table public.store_power_ups enable row level security;
revoke all on public.store_power_ups from public,anon,authenticated;

insert into public.store_catalog(sku,kind,rarity,price) values
 ('exp_boost_common','power_up','common',100),('exp_boost_rare','power_up','rare',220),('exp_boost_epic','power_up','epic',450),
 ('streak_shield_common','power_up','common',120),('streak_shield_rare','power_up','rare',220),('streak_shield_epic','power_up','epic',300);

create function public.activate_store_power_up(p_inventory_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=auth.uid();
  v_sku text;
  v_now timestamptz;
  v_multiplier numeric;
  v_days integer;
begin
  if v_user is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended('gymapp.exp:'||v_user::text,0));
  select sku into v_sku from public.store_inventory where offer_id=p_inventory_id and user_id=v_user;
  if not found then return jsonb_build_object('status','not_found'); end if;
  v_multiplier:=case v_sku when 'exp_boost_common' then 1.25 when 'exp_boost_rare' then 1.5 when 'exp_boost_epic' then 2 end;
  v_days:=case v_sku when 'streak_shield_common' then 1 when 'streak_shield_rare' then 2 when 'streak_shield_epic' then 3 end;
  if v_multiplier is null and v_days is null then return jsonb_build_object('status','not_found'); end if;
  if exists(select 1 from public.store_power_ups where offer_id=p_inventory_id) then
    return jsonb_build_object('status','already_activated');
  end if;
  perform public.rebuild_exp(v_user);
  v_now:=clock_timestamp();
  if exists(select 1 from public.store_power_ups where user_id=v_user and
    ((v_multiplier is not null and expires_at>v_now) or
     (v_days is not null and extra_days is not null and shield_gap is null))) then
    return jsonb_build_object('status','already_active');
  end if;
  insert into public.store_power_ups(offer_id,user_id,activated_at,expires_at,multiplier,extra_days)
  values(p_inventory_id,v_user,v_now,case when v_multiplier is not null then v_now+interval '24 hours' end,v_multiplier,v_days);
  return jsonb_build_object('status','activated');
end;
$$;
revoke execute on function public.activate_store_power_up(uuid) from public,anon;
grant execute on function public.activate_store_power_up(uuid) to authenticated;

create function public.power_up_exp(p_user uuid,p_at timestamptz,p_base integer,p_skill integer)
returns integer language sql stable set search_path='' as $$
  select floor(p_base * (100+p_skill)::numeric / 100 * coalesce((
    select multiplier from public.store_power_ups
    where user_id=p_user and p_at>=activated_at and p_at<expires_at
    order by activated_at desc limit 1
  ),1))::int - p_base;
$$;
revoke execute on function public.power_up_exp(uuid,timestamptz,integer,integer) from public,anon,authenticated;

-- Called only by rebuild under the account lock. Gap identity is the missing date range;
-- overlap prevents a late edit from spending another item on the same interruption.
create function public.streak_shield_bridges(p_user uuid,p_zone text,p_days date[],p_now timestamptz)
returns table(day date,final boolean) language plpgsql set search_path='' as $$
declare
  g record;
  equipped public.store_power_ups%rowtype;
  missing daterange;
  deadline timestamptz;
begin
  select * into equipped from public.store_power_ups where user_id=p_user and extra_days is not null and shield_gap is null;
  for g in select d,lag(d) over(order by d) as prev from unnest(p_days) as d loop
    if g.prev is null or g.d-g.prev<=4 then continue; end if;
    missing:=daterange(g.prev+1,g.d,'[)');
    if exists(select 1 from public.store_power_ups where user_id=p_user and shield_gap @> missing) then
      day:=g.d; final:=true; return next;
      continue;
    end if;
    if exists(select 1 from public.store_power_ups where user_id=p_user and shield_gap && missing) then
      continue;
    end if;
    -- A shield must be equipped before base grace runs out. A missing day's latest
    -- eligible recording is the end of the following local day, then 72h to sync.
    if equipped.offer_id is null or g.d-g.prev>4+equipped.extra_days or
        equipped.activated_at >= ((g.prev+5)::timestamp at time zone p_zone) then continue; end if;
    deadline:=((g.d+1)::timestamp at time zone p_zone)+interval '72 hours';
    day:=g.d;
    final:=p_now>=deadline;
    if final then
      update public.store_power_ups set shield_gap=missing where offer_id=equipped.offer_id;
    end if;
    equipped.offer_id:=null;
    return next;
  end loop;
end;
$$;
revoke execute on function public.streak_shield_bridges(uuid,text,date[],timestamptz) from public,anon,authenticated;

create function public.get_my_store_power_ups()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(offer_id::text,jsonb_build_object(
    'status',case when expires_at>statement_timestamp() then 'boost_active'
      when extra_days is not null and shield_gap is null then 'shield_equipped' else 'spent' end,
    'expires_at',expires_at)), '{}'::jsonb)
  from public.store_power_ups where user_id=auth.uid();
$$;
revoke execute on function public.get_my_store_power_ups() from public,anon;
grant execute on function public.get_my_store_power_ups() to authenticated;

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
  v_shield_provisional boolean;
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
      sum(public.power_up_exp(p_user_id,completed_at,exp_reward,public.skill_bonus_percent(p_user_id,'discipline',completed_at)))::int as bonus from (
      select local_date, exp_reward, completed_at from completed
      union all
      select local_date, exp_reward, completed_at from public.user_quests
      where user_id = p_user_id and completed_at is not null
    ) q group by local_date
  ), gaps as (
    select local_date, local_date - lag(local_date) over (order by local_date) > 4 as new_run
    from game_days where active
  ), bridges as materialized (
    select * from public.streak_shield_bridges(p_user_id,v_timezone,
      array(select local_date from gaps order by local_date),clock_timestamp())
  ), runs as (
    select count(*)::int as length, max(local_date) as last_day, permanent,
      coalesce(bool_or(not final),false) as provisional
    from (select local_date,permanent,count(*) filter (where new_run and
        (b.day is null or (permanent and not b.final))) over (partition by permanent order by local_date) as island,
        b.final
      from gaps cross join (values(false),(true)) modes(permanent)
      left join bridges b on b.day=gaps.local_date) g
    group by permanent,island
  ), attributed as (
    select e.*, attribution.skill_at, attribution.boost_at
    from effective e left join lateral (
      select min(s.recorded_at) as skill_at,
        min(s.recorded_at) filter (where s.local_date=e.local_date) as boost_at from ordered s
      where s.family=e.family and s.source_id=e.source_id and s.type not like '%.deleted'
        and s.local_date between (s.recorded_at at time zone v_timezone)::date-1
                             and (s.recorded_at at time zone v_timezone)::date
        and s.first_arrival between s.recorded_at and s.recorded_at+interval '72 hours'
        and not exists (select 1 from ordered x where x.family=s.family and x.source_id=s.source_id
          and (x.recorded_at=s.recorded_at or x.created_at=s.created_at)
          and (x.type,x.local_date,x.payload) is distinct from (s.type,s.local_date,s.payload))
    ) attribution on e.eligible
  ), spendable as (
    select a.*, verified, case when exists(select 1 from timed t where t.id=a.id) then a.boost_at end as eligible_boost_at,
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
       sum(public.power_up_exp(p_user_id,eligible_boost_at,set_exp+session_exp,public.skill_bonus_percent(p_user_id,'strength',skill_at))
        + public.power_up_exp(p_user_id,eligible_boost_at,minute_exp,public.skill_bonus_percent(p_user_id,'endurance',skill_at))
        + public.power_up_exp(p_user_id,eligible_boost_at,meal_exp,public.skill_bonus_percent(p_user_id,'nutrition',skill_at)))::int as bonus,
      bool_or(sets>=6) as workout_protein, bool_or(food_complete) as food_protein,
      bool_or(food_complete and public.skill_had_node(p_user_id,'nutrition',3,skill_at)) as food_skill_protein
    from capped group by local_date,verified
  ), daily as (
    select a.*,coalesce(v.workout_exp+v.cardio_exp+v.food_exp+v.bonus,0) as verified_exp,
      v.workout_protein as verified_workout_protein, v.food_protein as verified_food_protein,
      v.food_skill_protein as verified_food_skill_protein
    from skill_daily a left join skill_daily v on v.local_date=a.local_date and v.verified
    where not a.verified
  ), streak_thresholds as (
    select t.local_date,a.boost_at,a.skill_at,t.sets,t.food_complete,
      sum(t.minutes) over (partition by t.local_date order by a.boost_at,t.id) as total_minutes
    from timed t join attributed a on a.id=t.id
  ), streak_bonus as (
    select local_date,public.power_up_exp(p_user_id,min(boost_at),30,
      public.skill_bonus_percent(p_user_id,'discipline',min(skill_at))) as bonus
    from streak_thresholds where sets>=6 or food_complete or total_minutes>=20
    group by local_date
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
    where milestone <= (select max(length) from runs where permanent)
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
    coalesce(sum(streak_exp), 0), coalesce((select length from runs where not permanent and last_day >= v_today - 4
      order by last_day desc limit 1), 0), coalesce((select provisional from runs
        where not permanent and last_day>=v_today-4 order by last_day desc limit 1),false)
  into v_total, v_verified_total, v_quest_exp, v_streak_exp, v_streak, v_shield_provisional from totals;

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
    'current_streak', v_streak, 'shield_provisional', v_streak>0 and v_shield_provisional, 'quests', v_quests,
    'completed_quests', jsonb_array_length(jsonb_path_query_array(v_quests, '$[*] ? (@.completed == true)')));
end;
$$;
