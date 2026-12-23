begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(40);

-- ---------------------------------------------------------------------------
-- Struktur dan katalog
-- ---------------------------------------------------------------------------

select has_table('public', 'exercises', 'exercises ada');
select has_table('public', 'workout_sessions', 'workout_sessions ada');
select has_table('public', 'workout_sets', 'workout_sets ada');

select col_is_pk('public', 'workout_sessions', 'id', 'workout_sessions.id primary key');
select col_is_pk('public', 'workout_sets', 'id', 'workout_sets.id primary key');

select fk_ok(
  'public', 'workout_sessions', 'user_id', 'public', 'profiles', 'id',
  'sesi ikut terhapus dengan profil'
);
select fk_ok(
  'public', 'workout_sets', 'session_id', 'public', 'workout_sessions', 'id',
  'set ikut terhapus dengan sesi'
);
select fk_ok(
  'public', 'workout_sets', 'exercise_id', 'public', 'exercises', 'id',
  'set menunjuk katalog exercise'
);

select is(
  (select relrowsecurity from pg_class where oid = 'public.exercises'::regclass),
  true,
  'RLS exercises aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.workout_sessions'::regclass),
  true,
  'RLS workout_sessions aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.workout_sets'::regclass),
  true,
  'RLS workout_sets aktif'
);

select has_function(
  'public', 'save_workout_session',
  array['uuid', 'text', 'text', 'date', 'timestamptz', 'timestamptz', 'jsonb'],
  'simpan sesi ada'
);
select has_function(
  'public', 'delete_workout_session',
  array['uuid', 'date', 'timestamptz'],
  'hapus sesi ada'
);

select is((select count(*)::integer from public.exercises), 120, 'katalog berisi 120 exercise');
select is(
  (select count(*)::integer from public.exercises where gif_url is not null),
  120,
  'semua exercise punya GIF demo dari ExerciseDB'
);
select is(
  (select gif_url from public.exercises where slug = 'lat_pulldown'),
  'https://static.exercisedb.dev/media/qdRxqCj.gif',
  'GIF lat pulldown memakai gerakan cable pulldown yang benar'
);
select is(
  (select count(*)::integer from public.exercises where gif_url !~ '^https://static\.exercisedb\.dev/media/.+\.gif$'),
  0,
  'URL GIF memakai host ExerciseDB'
);
select is(
  (select count(*)::integer from public.exercises where lift_key is not null),
  3,
  'tiga lift rank ditandai'
);
select is(
  (select count(*)::integer from public.exercises
    where coalesce(description_en, '') = '' or coalesce(description_id, '') = ''),
  0,
  'semua exercise punya deskripsi Inggris dan Indonesia'
);
select is(
  (select count(*)::integer from public.exercises
    where cardinality(target_muscles) = 0 or cardinality(equipments) = 0),
  0,
  'semua exercise punya otot target dan alat'
);

-- ---------------------------------------------------------------------------
-- Dua pengguna uji. A punya berat 5 hari lalu, B hanya 60 hari lalu.
-- ---------------------------------------------------------------------------

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-00000000a001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'workout-a@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'workout_a', 'locale', 'id', 'timezone', 'Asia/Jakarta')
  ),
  (
    '00000000-0000-4000-8000-00000000b001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'workout-b@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'workout_b', 'locale', 'en', 'timezone', 'Asia/Jakarta')
  );

insert into public.body_weights (user_id, weight_kg, measured_at, local_date, recorded_at)
values
  (
    '00000000-0000-4000-8000-00000000a001', 81.50,
    now() - interval '5 days', current_date - 5, now() - interval '5 days'
  ),
  (
    '00000000-0000-4000-8000-00000000b001', 60.00,
    now() - interval '60 days', current_date - 60, now() - interval '60 days'
  );

-- ---------------------------------------------------------------------------
-- Pengguna A: klien tidak bisa menulis langsung, simpan lewat RPC.
-- ---------------------------------------------------------------------------

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a001","role":"authenticated"}';

select throws_ok(
  $$
    insert into public.workout_sessions (id, user_id, local_date, performed_at, recorded_at)
    values (
      '00000000-0000-4000-8000-000000005001',
      '00000000-0000-4000-8000-00000000a001',
      current_date, now(), now()
    )
  $$,
  '42501', null,
  'klien tidak bisa menulis sesi langsung'
);

select public.save_workout_session(
  '00000000-0000-4000-8000-000000005001',
  'Push day',
  'Fokus bench',
  current_date,
  now(),
  now(),
  (
    select jsonb_agg(
      jsonb_build_object(
        'exercise_id', e.id,
        'weight_kg', v.weight_kg,
        'reps', v.reps,
        'completed', v.completed
      ) order by v.ord
    )
    from (values
      ('bench_press', 60, 5, true, 1),
      ('back_squat', 100, 5, true, 2),
      ('deadlift', 120, 3, false, 3)
    ) as v(slug, weight_kg, reps, completed, ord)
    join public.exercises e on e.slug = v.slug
  )
);

select is(
  (select count(*)::integer from public.workout_sessions
    where id = '00000000-0000-4000-8000-000000005001'),
  1,
  'sesi tersimpan'
);
select is(
  (select count(*)::integer from public.workout_sets
    where session_id = '00000000-0000-4000-8000-000000005001'),
  3,
  'tiga set tersimpan'
);

reset role;

select is(
  (select count(*)::integer from public.activity_events
    where type = 'workout.saved'
      and source_id = '00000000-0000-4000-8000-000000005001'),
  1,
  'event workout.saved ditulis'
);
select is(
  (select (payload ->> 'sets_completed')::integer
    from public.activity_events
    where type = 'workout.saved'
      and source_id = '00000000-0000-4000-8000-000000005001'
    order by recorded_at asc
    limit 1),
  2,
  'hanya set selesai yang dihitung'
);
select is(
  (select jsonb_array_length(payload -> 'lifts')
    from public.activity_events
    where type = 'workout.saved'
      and source_id = '00000000-0000-4000-8000-000000005001'
    order by recorded_at asc
    limit 1),
  2,
  'lift yang tidak selesai tidak masuk kontrak'
);
select is(
  (select payload -> 'lifts' -> 0 ->> 'lift'
    from public.activity_events
    where type = 'workout.saved'
      and source_id = '00000000-0000-4000-8000-000000005001'
    order by recorded_at asc
    limit 1),
  'bench',
  'lift pertama mengikuti urutan set'
);
select is(
  (select (payload ->> 'bodyweight_kg')::numeric
    from public.activity_events
    where type = 'workout.saved'
      and source_id = '00000000-0000-4000-8000-000000005001'
    order by recorded_at asc
    limit 1),
  81.50::numeric,
  'berat badan 30 hari terakhir dipakai'
);

-- ---------------------------------------------------------------------------
-- Pengguna A: menyimpan ulang sesi mengganti set dan menghitung ulang event.
-- ---------------------------------------------------------------------------

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a001","role":"authenticated"}';

select public.save_workout_session(
  '00000000-0000-4000-8000-000000005001',
  'Push day',
  null,
  current_date,
  now() + interval '1 minute',
  now() + interval '1 minute',
  jsonb_build_array(
    jsonb_build_object(
      'exercise_id', (select id from public.exercises where slug = 'deadlift'),
      'weight_kg', 125,
      'reps', 3,
      'completed', true
    )
  )
);

reset role;

select is(
  (select count(*)::integer from public.workout_sets
    where session_id = '00000000-0000-4000-8000-000000005001'),
  1,
  'menyimpan ulang mengganti seluruh set'
);
select is(
  (select e.slug
    from public.workout_sets ws
    join public.exercises e on e.id = ws.exercise_id
    where ws.session_id = '00000000-0000-4000-8000-000000005001'),
  'deadlift',
  'set baru menggantikan set lama'
);
select is(
  (select (payload ->> 'sets_completed')::integer
    from public.activity_events
    where type = 'workout.saved'
      and source_id = '00000000-0000-4000-8000-000000005001'
    order by recorded_at desc
    limit 1),
  1,
  'event terbaru menghitung ulang set'
);

-- ---------------------------------------------------------------------------
-- Pengguna B: isolasi data, berat badan kedaluwarsa, dan penolakan lintas akun.
-- ---------------------------------------------------------------------------

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b001","role":"authenticated"}';

select is(
  (select count(*)::integer from public.workout_sessions
    where id = '00000000-0000-4000-8000-000000005001'),
  0,
  'pengguna lain tidak bisa membaca sesi'
);

select public.save_workout_session(
  '00000000-0000-4000-8000-000000005002',
  'Leg day',
  null,
  current_date,
  now() + interval '3 minutes',
  now() + interval '3 minutes',
  jsonb_build_array(
    jsonb_build_object(
      'exercise_id', (select id from public.exercises where slug = 'back_squat'),
      'weight_kg', 50,
      'reps', 5,
      'completed', true
    )
  )
);

select is(
  (select count(*)::integer from public.workout_sessions
    where id = '00000000-0000-4000-8000-000000005002'),
  1,
  'pengguna B menyimpan sesi sendiri'
);

reset role;

select is(
  (select payload -> 'bodyweight_kg'
    from public.activity_events
    where type = 'workout.saved'
      and source_id = '00000000-0000-4000-8000-000000005002'),
  'null'::jsonb,
  'berat lebih dari 30 hari menghasilkan null'
);

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b001","role":"authenticated"}';

select throws_ok(
  $$
    select public.save_workout_session(
      '00000000-0000-4000-8000-000000005001',
      'Hijack', null, current_date, now(), now(), '[{}]'::jsonb
    )
  $$,
  'P0001', 'session_not_found',
  'tidak bisa menimpa sesi pengguna lain'
);

select throws_ok(
  $$
    select public.delete_workout_session(
      '00000000-0000-4000-8000-000000005001', current_date, now()
    )
  $$,
  'P0001', 'session_not_found',
  'tidak bisa menghapus sesi pengguna lain'
);

-- ---------------------------------------------------------------------------
-- Pengguna A: hapus sesi dan tulis event.
-- ---------------------------------------------------------------------------

set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a001","role":"authenticated"}';

select lives_ok(
  $$
    select public.delete_workout_session(
      '00000000-0000-4000-8000-000000005001',
      current_date,
      now() + interval '4 minutes'
    )
  $$,
  'pemilik bisa menghapus sesi'
);

select is(
  (select count(*)::integer from public.workout_sessions
    where id = '00000000-0000-4000-8000-000000005001'),
  0,
  'sesi hilang setelah dihapus'
);
select is(
  (select count(*)::integer from public.workout_sets
    where session_id = '00000000-0000-4000-8000-000000005001'),
  0,
  'set ikut terhapus'
);

reset role;

select is(
  (select count(*)::integer from public.activity_events
    where type = 'workout.deleted'
      and source_id = '00000000-0000-4000-8000-000000005001'),
  1,
  'event workout.deleted ditulis'
);

select * from finish();
rollback;
