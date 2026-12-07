-- Fase 1 - Dev A: pencatatan latihan.
-- Katalog exercise bersifat referensi; sesi dan set ditulis lewat RPC agar
-- activity_events selalu mengikuti kontrak Dev A -> Dev B.

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9_]{2,40}$'),
  name_en text not null
    check (char_length(name_en) between 1 and 80),
  name_id text not null
    check (char_length(name_id) between 1 and 80),
  lift_key text
    check (lift_key is null or lift_key in ('squat', 'bench', 'deadlift')),
  category text not null default 'other'
    check (category in ('legs', 'chest', 'back', 'shoulders', 'arms', 'core', 'other')),
  is_compound boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.exercises is
  'Katalog exercise referensi. Hanya dibaca klien; lift_key menandai squat, bench, dan deadlift untuk rank.';

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null default 'Workout'
    check (char_length(name) between 1 and 80),
  notes text
    check (notes is null or char_length(notes) <= 2000),
  local_date date not null,
  performed_at timestamptz not null,
  recorded_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.workout_sessions is
  'Satu sesi latihan milik pengguna. Menyimpan ulang sesi menulis event workout.saved terbaru.';

create index workout_sessions_user_performed_idx
  on public.workout_sessions (user_id, performed_at desc);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  position integer not null check (position > 0),
  weight_kg numeric(6, 2) not null check (weight_kg between 0 and 1000),
  reps integer not null check (reps between 1 and 100),
  completed boolean not null default true,
  created_at timestamptz not null default now(),
  unique (session_id, position)
);

comment on table public.workout_sets is
  'Set di dalam sesi. Hanya set completed yang dihitung untuk event dan rank.';

create index workout_sets_session_idx
  on public.workout_sets (session_id, position);

create index workout_sets_exercise_idx
  on public.workout_sets (exercise_id);

create trigger workout_sessions_touch_updated_at
  before update on public.workout_sessions
  for each row execute function public.touch_updated_at();

-- Katalog awal. Nama Indonesia memakai istilah gym yang umum dipakai.
insert into public.exercises (slug, name_en, name_id, lift_key, category, is_compound)
values
  ('back_squat', 'Back squat', 'Back squat', 'squat', 'legs', true),
  ('bench_press', 'Bench press', 'Bench press', 'bench', 'chest', true),
  ('deadlift', 'Deadlift', 'Deadlift', 'deadlift', 'back', true),
  ('overhead_press', 'Overhead press', 'Overhead press', null, 'shoulders', true),
  ('barbell_row', 'Barbell row', 'Barbell row', null, 'back', true),
  ('pull_up', 'Pull-up', 'Pull-up', null, 'back', true),
  ('leg_press', 'Leg press', 'Leg press', null, 'legs', true),
  ('walking_lunge', 'Walking lunge', 'Walking lunge', null, 'legs', true),
  ('lateral_raise', 'Lateral raise', 'Lateral raise', null, 'shoulders', false),
  ('dumbbell_curl', 'Dumbbell curl', 'Dumbbell curl', null, 'arms', false),
  ('triceps_pushdown', 'Triceps pushdown', 'Triceps pushdown', null, 'arms', false),
  ('plank', 'Plank', 'Plank', null, 'core', false)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- RLS: klien hanya membaca; penulisan lewat RPC di bawah.
-- ---------------------------------------------------------------------------

alter table public.exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;

create policy "exercises_select_authenticated"
  on public.exercises for select
  to authenticated
  using (true);

create policy "workout_sessions_select_own"
  on public.workout_sessions for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "workout_sets_select_own"
  on public.workout_sets for select
  to authenticated
  using (
    exists (
      select 1
      from public.workout_sessions s
      where s.id = session_id
        and s.user_id = (select auth.uid())
    )
  );

grant select on public.exercises to authenticated;
grant select on public.workout_sessions to authenticated;
grant select on public.workout_sets to authenticated;

revoke insert, update, delete on public.exercises from anon, authenticated;
revoke insert, update, delete on public.workout_sessions from anon, authenticated;
revoke insert, update, delete on public.workout_sets from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Simpan sesi + set secara atomik dan tulis event workout.saved.
-- ---------------------------------------------------------------------------

create function public.save_workout_session(
  p_session_id uuid,
  p_name text,
  p_notes text,
  p_local_date date,
  p_performed_at timestamptz,
  p_recorded_at timestamptz,
  p_sets jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_session_id uuid := coalesce(p_session_id, gen_random_uuid());
  v_name text;
  v_performed_at timestamptz;
  v_set jsonb;
  v_position integer := 0;
  v_exercise_id uuid;
  v_weight numeric;
  v_reps numeric;
  v_completed boolean;
  v_sets_completed integer;
  v_bodyweight numeric;
  v_lifts jsonb;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  if p_local_date is null then
    raise exception using message = 'local_date_required';
  end if;

  if p_recorded_at is null then
    raise exception using message = 'recorded_at_required';
  end if;

  if p_sets is null or jsonb_typeof(p_sets) <> 'array' then
    raise exception using message = 'invalid_sets';
  end if;

  if jsonb_array_length(p_sets) < 1 then
    raise exception using message = 'empty_sets';
  end if;

  if jsonb_array_length(p_sets) > 100 then
    raise exception using message = 'too_many_sets';
  end if;

  v_name := left(coalesce(nullif(trim(coalesce(p_name, '')), ''), 'Workout'), 80);
  v_performed_at := coalesce(p_performed_at, p_recorded_at);

  insert into public.workout_sessions (
    id, user_id, name, notes, local_date, performed_at, recorded_at
  )
  values (
    v_session_id,
    v_uid,
    v_name,
    nullif(left(trim(coalesce(p_notes, '')), 2000), ''),
    p_local_date,
    v_performed_at,
    p_recorded_at
  )
  on conflict (id) do update
    set
      name = excluded.name,
      notes = excluded.notes,
      local_date = excluded.local_date,
      performed_at = excluded.performed_at,
      recorded_at = excluded.recorded_at
    where public.workout_sessions.user_id = v_uid
  returning id into v_session_id;

  if v_session_id is null then
    raise exception using message = 'session_not_found';
  end if;

  delete from public.workout_sets where session_id = v_session_id;

  for v_set in select value from jsonb_array_elements(p_sets) as t(value) loop
    v_position := v_position + 1;

    if jsonb_typeof(v_set) <> 'object' then
      raise exception using message = 'invalid_set';
    end if;

    if jsonb_typeof(v_set -> 'exercise_id') <> 'string' then
      raise exception using message = 'invalid_exercise';
    end if;

    v_exercise_id := (v_set ->> 'exercise_id')::uuid;

    if not exists (select 1 from public.exercises e where e.id = v_exercise_id) then
      raise exception using message = 'exercise_not_found';
    end if;

    if jsonb_typeof(v_set -> 'weight_kg') <> 'number' then
      raise exception using message = 'invalid_weight';
    end if;

    v_weight := (v_set ->> 'weight_kg')::numeric;

    if v_weight < 0 or v_weight > 1000 then
      raise exception using message = 'invalid_weight';
    end if;

    if jsonb_typeof(v_set -> 'reps') <> 'number' then
      raise exception using message = 'invalid_reps';
    end if;

    v_reps := (v_set ->> 'reps')::numeric;

    if v_reps <> trunc(v_reps) or v_reps < 1 or v_reps > 100 then
      raise exception using message = 'invalid_reps';
    end if;

    v_completed := true;
    if v_set ? 'completed' then
      if jsonb_typeof(v_set -> 'completed') <> 'boolean' then
        raise exception using message = 'invalid_completed';
      end if;
      v_completed := (v_set ->> 'completed')::boolean;
    end if;

    insert into public.workout_sets (
      session_id, exercise_id, position, weight_kg, reps, completed
    )
    values (
      v_session_id, v_exercise_id, v_position, v_weight, v_reps::integer, v_completed
    );
  end loop;

  select count(*)::integer
  into v_sets_completed
  from public.workout_sets
  where session_id = v_session_id
    and completed;

  select bw.weight_kg
  into v_bodyweight
  from public.body_weights bw
  where bw.user_id = v_uid
    and bw.measured_at <= p_recorded_at
    and bw.measured_at >= p_recorded_at - interval '30 days'
  order by bw.measured_at desc
  limit 1;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'lift', e.lift_key,
        'weight_kg', ws.weight_kg,
        'reps', ws.reps
      )
      order by ws.position
    ),
    '[]'::jsonb
  )
  into v_lifts
  from public.workout_sets ws
  join public.exercises e on e.id = ws.exercise_id
  where ws.session_id = v_session_id
    and ws.completed
    and e.lift_key is not null;

  insert into public.activity_events (
    user_id, type, source_id, local_date, recorded_at, payload
  )
  values (
    v_uid,
    'workout.saved',
    v_session_id::text,
    p_local_date,
    p_recorded_at,
    jsonb_build_object(
      'bodyweight_kg', v_bodyweight,
      'sets_completed', v_sets_completed,
      'lifts', v_lifts
    )
  );

  return v_session_id;
end;
$$;

comment on function public.save_workout_session(uuid, text, text, date, timestamptz, timestamptz, jsonb) is
  'Menyimpan sesi dan mengganti set dalam satu transaksi, lalu menulis workout.saved. bodyweight_kg null bila berat terakhir lebih dari 30 hari.';

revoke all on function public.save_workout_session(
  uuid, text, text, date, timestamptz, timestamptz, jsonb
) from public, anon;
grant execute on function public.save_workout_session(
  uuid, text, text, date, timestamptz, timestamptz, jsonb
) to authenticated;

-- ---------------------------------------------------------------------------
-- Hapus sesi dan tulis event workout.deleted.
-- ---------------------------------------------------------------------------

create function public.delete_workout_session(
  p_session_id uuid,
  p_local_date date,
  p_recorded_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  if p_session_id is null then
    raise exception using message = 'session_required';
  end if;

  if p_local_date is null then
    raise exception using message = 'local_date_required';
  end if;

  if p_recorded_at is null then
    raise exception using message = 'recorded_at_required';
  end if;

  delete from public.workout_sessions
  where id = p_session_id
    and user_id = v_uid;

  if not found then
    raise exception using message = 'session_not_found';
  end if;

  insert into public.activity_events (
    user_id, type, source_id, local_date, recorded_at, payload
  )
  values (
    v_uid,
    'workout.deleted',
    p_session_id::text,
    p_local_date,
    p_recorded_at,
    '{}'::jsonb
  );
end;
$$;

comment on function public.delete_workout_session(uuid, date, timestamptz) is
  'Menghapus sesi milik pengguna dan menulis workout.deleted untuk Dev B.';

revoke all on function public.delete_workout_session(uuid, date, timestamptz) from public, anon;
grant execute on function public.delete_workout_session(uuid, date, timestamptz) to authenticated;
