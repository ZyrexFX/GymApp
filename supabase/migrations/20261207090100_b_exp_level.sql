create function public.level_for_exp(p_total_exp bigint)
returns integer
language sql
immutable
strict
set search_path = ''
as $$
  select floor((1 + sqrt(1 + greatest(p_total_exp, 0)::numeric * 0.08)) / 2)::integer;
$$;

revoke execute on function public.level_for_exp(bigint) from public, anon, authenticated;

create table public.exp_ledger (
  user_id uuid not null references public.profiles(id) on delete cascade,
  local_date date not null,
  workout_exp integer not null check (workout_exp between 0 and 150),
  cardio_exp integer not null check (cardio_exp between 0 and 90),
  food_exp integer not null check (food_exp in (0, 30)),
  primary key (user_id, local_date)
);

create table public.protein_ledger (
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  reward_key text not null,
  amount integer not null check (amount <> 0),
  created_at timestamptz not null default now(),
  primary key (user_id, reason, reward_key)
);

create table public.exp_level_state (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  highest_level integer not null check (highest_level >= 1)
);

alter table public.exp_ledger enable row level security;
alter table public.protein_ledger enable row level security;
alter table public.exp_level_state enable row level security;

create policy exp_ledger_select_own on public.exp_ledger for select to authenticated
  using (user_id = (select auth.uid()));
create policy protein_ledger_select_own on public.protein_ledger for select to authenticated
  using (user_id = (select auth.uid()));
create policy exp_level_state_select_own on public.exp_level_state for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.exp_ledger, public.protein_ledger, public.exp_level_state from anon, authenticated;
grant select on public.exp_ledger, public.protein_ledger, public.exp_level_state to authenticated;

create function public.rebuild_exp(p_user_id uuid)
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
begin
  -- The lock covers the event snapshot, ledger replacement and permanent grants.
  perform pg_advisory_xact_lock(hashtextextended('gymapp.exp:' || p_user_id::text, 0));

  select coalesce(t.name, 'UTC') into strict v_timezone
  from public.profiles p left join pg_timezone_names t on t.name = p.timezone
  where p.id = p_user_id;
  v_today := (now() at time zone v_timezone)::date;

  -- ponytail: replay account history on demand; add an EXP-only dirty-day projection if logs grow.
  delete from public.exp_ledger where user_id = p_user_id;

  with source_events as (
    select e.*, split_part(e.type, '.', 1) as family
    from public.activity_events e
    where e.user_id = p_user_id and e.type in (
      'workout.saved', 'workout.deleted', 'cardio.saved', 'cardio.deleted', 'food_day.updated'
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
  ), projected as (
    insert into public.exp_ledger (user_id, local_date, workout_exp, cardio_exp, food_exp)
    select p_user_id, local_date, workout_exp, cardio_exp, food_exp from daily
    where workout_exp + cardio_exp + food_exp > 0
  ), credited as (
    insert into public.protein_ledger (user_id, reason, reward_key, amount)
    select p_user_id, reward.reason, d.local_date::text, reward.amount
    from daily d cross join lateral (values
      ('workout_day', 15, d.workout_protein), ('food_day', 10, d.food_protein)
    ) as reward(reason, amount, earned)
    where reward.earned
    on conflict do nothing
  )
  select coalesce(sum(workout_exp + cardio_exp + food_exp), 0), coalesce(sum(verified_exp), 0)
  into v_total, v_verified_total from daily;

  v_current := public.level_for_exp(v_total);
  v_verified := public.level_for_exp(v_verified_total);
  insert into public.exp_level_state (user_id, highest_level) values (p_user_id, v_verified)
  on conflict (user_id) do update set highest_level = greatest(exp_level_state.highest_level, excluded.highest_level)
  returning highest_level into v_highest;

  insert into public.protein_ledger (user_id, reason, reward_key, amount)
  select p_user_id, 'level', level::text, 50 from generate_series(2, v_highest) as level
  on conflict do nothing;

  select coalesce(sum(amount), 0) into v_protein from public.protein_ledger where user_id = p_user_id;
  return jsonb_build_object('total_exp', v_total, 'current_level', v_current,
    'highest_level', v_highest, 'skill_points_earned', v_highest / 3, 'protein_balance', v_protein);
end;
$$;

revoke execute on function public.rebuild_exp(uuid) from public, anon, authenticated;
grant execute on function public.rebuild_exp(uuid) to service_role;

create function public.get_my_exp()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;
  return public.rebuild_exp(v_user_id);
end;
$$;

revoke execute on function public.get_my_exp() from public, anon;
grant execute on function public.get_my_exp() to authenticated;
