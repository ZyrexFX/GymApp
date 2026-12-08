begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(29);

-- ---------------------------------------------------------------------------
-- Struktur
-- ---------------------------------------------------------------------------

select has_table('public', 'cardio_logs', 'cardio_logs ada');
select col_is_pk('public', 'cardio_logs', 'id', 'cardio_logs.id primary key');
select fk_ok(
  'public', 'cardio_logs', 'user_id', 'public', 'profiles', 'id',
  'cardio ikut terhapus dengan profil'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.cardio_logs'::regclass),
  true,
  'RLS cardio_logs aktif'
);

select has_function(
  'public', 'save_cardio_log',
  array['uuid', 'text', 'integer', 'numeric', 'date', 'timestamptz', 'timestamptz'],
  'simpan cardio ada'
);
select has_function(
  'public', 'delete_cardio_log',
  array['uuid', 'date', 'timestamptz'],
  'hapus cardio ada'
);

-- ---------------------------------------------------------------------------
-- Dua pengguna uji.
-- ---------------------------------------------------------------------------

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-00000000a002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'cardio-a@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'cardio_a', 'locale', 'id', 'timezone', 'Asia/Jakarta')
  ),
  (
    '00000000-0000-4000-8000-00000000b002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'cardio-b@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'cardio_b', 'locale', 'en', 'timezone', 'Asia/Jakarta')
  );

-- ---------------------------------------------------------------------------
-- Pengguna A: klien tidak bisa menulis langsung, simpan lewat RPC.
-- ---------------------------------------------------------------------------

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a002","role":"authenticated"}';

select throws_ok(
  $$
    insert into public.cardio_logs (user_id, type, minutes, local_date, performed_at, recorded_at)
    values (
      '00000000-0000-4000-8000-00000000a002',
      'run', 30, current_date, now(), now()
    )
  $$,
  '42501', null,
  'klien tidak bisa menulis cardio langsung'
);

select lives_ok(
  $$
    select public.save_cardio_log(
      '00000000-0000-4000-8000-000000006001',
      'run', 45, 7.50, current_date, now(), now()
    )
  $$,
  'pengguna A menyimpan cardio'
);

select is(
  (select count(*)::integer from public.cardio_logs
    where id = '00000000-0000-4000-8000-000000006001'),
  1,
  'cardio tersimpan'
);
select is(
  (select distance_km from public.cardio_logs
    where id = '00000000-0000-4000-8000-000000006001'),
  7.50::numeric,
  'jarak opsional tersimpan'
);

reset role;

select is(
  (select count(*)::integer from public.activity_events
    where type = 'cardio.saved'
      and source_id = '00000000-0000-4000-8000-000000006001'),
  1,
  'event cardio.saved ditulis'
);
select is(
  (select (payload ->> 'minutes')::integer
    from public.activity_events
    where type = 'cardio.saved'
      and source_id = '00000000-0000-4000-8000-000000006001'),
  45,
  'payload cardio.saved berisi menit'
);

-- ---------------------------------------------------------------------------
-- Pengguna A: simpan ulang menghitung ulang event, jarak boleh null.
-- ---------------------------------------------------------------------------

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a002","role":"authenticated"}';

select lives_ok(
  $$
    select public.save_cardio_log(
      '00000000-0000-4000-8000-000000006001',
      'cycle', 30, null, current_date, now(), now() + interval '1 minute'
    )
  $$,
  'pengguna A menyimpan ulang cardio'
);

select is(
  (select type from public.cardio_logs
    where id = '00000000-0000-4000-8000-000000006001'),
  'cycle',
  'jenis cardio diperbarui'
);
select is(
  (select distance_km from public.cardio_logs
    where id = '00000000-0000-4000-8000-000000006001'),
  null::numeric,
  'jarak bisa dikosongkan'
);

select throws_ok(
  $$
    select public.save_cardio_log(
      gen_random_uuid(), 'boxing', 30, null, current_date, now(), now()
    )
  $$,
  'P0001', 'invalid_cardio_type',
  'jenis cardio tidak dikenal ditolak'
);

select throws_ok(
  $$
    select public.save_cardio_log(
      gen_random_uuid(), 'run', 0, null, current_date, now(), now()
    )
  $$,
  'P0001', 'invalid_minutes',
  'durasi nol ditolak'
);

select throws_ok(
  $$
    select public.save_cardio_log(
      gen_random_uuid(), 'run', 1441, null, current_date, now(), now()
    )
  $$,
  'P0001', 'invalid_minutes',
  'durasi lebih dari sehari ditolak'
);

select throws_ok(
  $$
    select public.save_cardio_log(
      gen_random_uuid(), 'run', 30, -0.1, current_date, now(), now()
    )
  $$,
  'P0001', 'invalid_distance',
  'jarak negatif ditolak'
);

reset role;

select is(
  (select (payload ->> 'minutes')::integer
    from public.activity_events
    where type = 'cardio.saved'
      and source_id = '00000000-0000-4000-8000-000000006001'
    order by recorded_at desc
    limit 1),
  30,
  'event terbaru memakai durasi baru'
);

-- ---------------------------------------------------------------------------
-- Pengguna B: isolasi data dan penolakan lintas akun.
-- ---------------------------------------------------------------------------

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b002","role":"authenticated"}';

select is(
  (select count(*)::integer from public.cardio_logs
    where id = '00000000-0000-4000-8000-000000006001'),
  0,
  'pengguna lain tidak bisa membaca cardio'
);

select throws_ok(
  $$
    select public.save_cardio_log(
      '00000000-0000-4000-8000-000000006001',
      'walk', 20, null, current_date, now(), now()
    )
  $$,
  'P0001', 'cardio_not_found',
  'tidak bisa menimpa cardio pengguna lain'
);

select throws_ok(
  $$
    select public.delete_cardio_log(
      '00000000-0000-4000-8000-000000006001', current_date, now()
    )
  $$,
  'P0001', 'cardio_not_found',
  'tidak bisa menghapus cardio pengguna lain'
);

select lives_ok(
  $$
    select public.save_cardio_log(
      '00000000-0000-4000-8000-000000006002',
      'swim', 25, 1.00, current_date, now(), now()
    )
  $$,
  'pengguna B menyimpan cardio sendiri'
);

select is(
  (select count(*)::integer from public.cardio_logs
    where id = '00000000-0000-4000-8000-000000006002'),
  1,
  'cardio pengguna B tersimpan'
);

-- ---------------------------------------------------------------------------
-- Pengguna A: hapus cardio dan tulis event.
-- ---------------------------------------------------------------------------

set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a002","role":"authenticated"}';

select lives_ok(
  $$
    select public.delete_cardio_log(
      '00000000-0000-4000-8000-000000006001', current_date, now() + interval '2 minutes'
    )
  $$,
  'pemilik bisa menghapus cardio'
);

select is(
  (select count(*)::integer from public.cardio_logs
    where id = '00000000-0000-4000-8000-000000006001'),
  0,
  'cardio hilang setelah dihapus'
);

reset role;

select is(
  (select count(*)::integer from public.activity_events
    where type = 'cardio.deleted'
      and source_id = '00000000-0000-4000-8000-000000006001'),
  1,
  'event cardio.deleted ditulis'
);
select is(
  (select payload
    from public.activity_events
    where type = 'cardio.deleted'
      and source_id = '00000000-0000-4000-8000-000000006001'),
  '{}'::jsonb,
  'payload cardio.deleted kosong'
);

select * from finish();
rollback;
