alter table public.exp_ledger
  add column quest_exp integer not null default 0 check (quest_exp in (0, 40, 80, 120)),
  add column streak_exp integer not null default 0 check (streak_exp in (0, 30));

create table public.user_quests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  local_date date not null,
  category text not null check (category in ('activity','nutrition','light')),
  quest_key text not null check (quest_key in ('activity_sets','activity_cardio','nutrition_meals','light_weigh_in','light_cardio')),
  completed_at timestamptz,
  exp_reward integer not null default 40 check (exp_reward = 40),
  protein_reward integer not null default 10 check (protein_reward = 10),
  primary key(user_id, local_date, category),
  unique(user_id, local_date, quest_key)
);
alter table public.user_quests enable row level security;
create policy user_quests_select_own on public.user_quests for select to authenticated
  using(user_id=(select auth.uid()));
revoke all on public.user_quests from anon, authenticated;
grant select on public.user_quests to authenticated;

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
        then greatest(0, least(30, trunc((payload->>'minutes')::numeric)))::int else 0 end as minutes,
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
    returning q.local_date, q.category, q.exp_reward, q.protein_reward
  ), quest_daily as (
    select local_date, sum(exp_reward)::int as quest_exp from (
      select local_date, exp_reward from completed
      union all
      select local_date, exp_reward from public.user_quests
      where user_id = p_user_id and completed_at is not null
    ) q group by local_date
  ), gaps as (
    select local_date, local_date - lag(local_date) over (order by local_date) > 4 as new_run
    from game_days where active
  ), runs as (
    select count(*)::int as length, max(local_date) as last_day
    from (select local_date, count(*) filter (where new_run) over (order by local_date) as island from gaps) g
    group by island
  ), daily as (
    select local_date,
      least(20, sum(sets))::int * 5 + case when bool_or(sets >= 6) then 50 else 0 end as workout_exp,
      least(30, sum(minutes))::int * 3 as cardio_exp,
      case when bool_or(food_complete) then 30 else 0 end as food_exp,
      least(20, coalesce(sum(sets) filter (where eligible), 0))::int * 5
        + case when bool_or(eligible and sets >= 6) then 50 else 0 end
        + least(30, coalesce(sum(minutes) filter (where eligible), 0))::int * 3
        + case when bool_or(eligible and food_complete) then 30 else 0 end as verified_exp,
      bool_or(eligible and sets >= 6) as workout_protein,
      bool_or(eligible and food_complete) as food_protein
    from effective
    group by local_date
  ), totals as (
    select local_date, coalesce(workout_exp, 0) as workout_exp, coalesce(cardio_exp, 0) as cardio_exp,
      coalesce(food_exp, 0) as food_exp, coalesce(quest_exp, 0) as quest_exp,
      case when g.local_date is null then 0 else 30 end as streak_exp, coalesce(verified_exp, 0) as verified_exp
    from daily full join quest_daily using (local_date) full join gaps g using (local_date)
  ), projected as (
    insert into public.exp_ledger (user_id, local_date, workout_exp, cardio_exp, food_exp, quest_exp, streak_exp)
    select p_user_id, local_date, workout_exp, cardio_exp, food_exp, quest_exp, streak_exp from totals
    where workout_exp + cardio_exp + food_exp + quest_exp + streak_exp > 0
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
      ('workout_day', 15, d.workout_protein), ('food_day', 10, d.food_protein)
    ) as reward(reason, amount, earned)
    where reward.earned
    on conflict do nothing
  )
  select coalesce(sum(workout_exp + cardio_exp + food_exp + quest_exp + streak_exp), 0),
    coalesce(sum(verified_exp + quest_exp + streak_exp), 0), coalesce(sum(quest_exp), 0),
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

create function public.get_my_quest_streak()
returns jsonb language sql security invoker set search_path = ''
as $$ select public.get_my_exp(); $$;

revoke execute on function public.get_my_quest_streak() from public, anon;
grant execute on function public.get_my_quest_streak() to authenticated;
