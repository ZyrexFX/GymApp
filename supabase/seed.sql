-- Akun uji lokal untuk Dev A dan Dev B.
-- Password keduanya: GymApp123!
--
--   dev-a@gymapp.local  / dev_a  / locale id
--   dev-b@gymapp.local  / dev_b  / locale en
--
-- Data ini hanya untuk database lokal. Jangan pakai di produksi.

do $$
declare
  v_dev_a uuid := '00000000-0000-4000-8000-00000000000a';
  v_dev_b uuid := '00000000-0000-4000-8000-00000000000b';
  v_instance uuid := '00000000-0000-0000-0000-000000000000';
begin
  -- GoTrue membaca kolom token sebagai string Go, jadi NULL membuat login gagal
  -- dengan "convert NULL to string is unsupported". Isi dengan string kosong.
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token,
    reauthentication_token,
    created_at, updated_at
  )
  values
    (
      v_dev_a, v_instance, 'authenticated', 'authenticated',
      'dev-a@gymapp.local', extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
      now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('username', 'dev_a', 'display_name', 'Dev A', 'locale', 'id', 'timezone', 'Asia/Jakarta'),
      '', '', '', '',
      '', '', '',
      '',
      now() - interval '30 days', now()
    ),
    (
      v_dev_b, v_instance, 'authenticated', 'authenticated',
      'dev-b@gymapp.local', extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
      now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('username', 'dev_b', 'display_name', 'Dev B', 'locale', 'en', 'timezone', 'Asia/Jakarta'),
      '', '', '', '',
      '', '', '',
      '',
      now() - interval '30 days', now()
    )
  on conflict (id) do nothing;

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider,
    last_sign_in_at, created_at, updated_at
  )
  values
    (
      gen_random_uuid(), v_dev_a, v_dev_a::text,
      jsonb_build_object('sub', v_dev_a::text, 'email', 'dev-a@gymapp.local', 'email_verified', true),
      'email', now(), now() - interval '30 days', now()
    ),
    (
      gen_random_uuid(), v_dev_b, v_dev_b::text,
      jsonb_build_object('sub', v_dev_b::text, 'email', 'dev-b@gymapp.local', 'email_verified', true),
      'email', now(), now() - interval '30 days', now()
    )
  on conflict do nothing;
end;
$$;

update public.profiles
set
  display_name = 'Dev A',
  gender = 'male',
  birth_date = date '2001-03-14',
  height_cm = 172,
  activity_level = 'moderate',
  goal = 'bulking',
  locale = 'id',
  timezone = 'Asia/Jakarta',
  health_consent_at = now() - interval '30 days',
  health_flags = false,
  onboarded_at = now() - interval '30 days'
where id = '00000000-0000-4000-8000-00000000000a';

update public.profiles
set
  display_name = 'Dev B',
  gender = 'female',
  birth_date = date '1999-08-02',
  height_cm = 165,
  activity_level = 'active',
  goal = 'maintenance',
  locale = 'en',
  timezone = 'Asia/Jakarta',
  health_consent_at = now() - interval '30 days',
  health_flags = false,
  onboarded_at = now() - interval '30 days'
where id = '00000000-0000-4000-8000-00000000000b';

-- Riwayat berat badan (memicu event weight.logged).
insert into public.body_weights (user_id, weight_kg, measured_at, local_date, recorded_at, source)
values
  (
    '00000000-0000-4000-8000-00000000000a', 72.40,
    now() - interval '21 days', current_date - 21, now() - interval '21 days', 'onboarding'
  ),
  (
    '00000000-0000-4000-8000-00000000000a', 71.80,
    now() - interval '10 days', current_date - 10, now() - interval '10 days', 'manual'
  ),
  (
    '00000000-0000-4000-8000-00000000000a', 71.20,
    now() - interval '1 day', current_date - 1, now() - interval '1 day', 'manual'
  ),
  (
    '00000000-0000-4000-8000-00000000000b', 60.40,
    now() - interval '21 days', current_date - 21, now() - interval '21 days', 'onboarding'
  ),
  (
    '00000000-0000-4000-8000-00000000000b', 59.90,
    now() - interval '10 days', current_date - 10, now() - interval '10 days', 'manual'
  ),
  (
    '00000000-0000-4000-8000-00000000000b', 59.50,
    now() - interval '1 day', current_date - 1, now() - interval '1 day', 'manual'
  );

-- Contoh event sesuai kontrak Dev A -> Dev B.
insert into public.activity_events (
  user_id, type, source_id, local_date, recorded_at, payload, processed_at
)
values
  (
    '00000000-0000-4000-8000-00000000000a',
    'workout.saved',
    'seed-workout-a-1',
    current_date - 1,
    now() - interval '1 day',
    jsonb_build_object(
      'bodyweight_kg', 71.20,
      'sets_completed', 16,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'squat', 'weight_kg', 90, 'reps', 5),
        jsonb_build_object('lift', 'bench', 'weight_kg', 60, 'reps', 5),
        jsonb_build_object('lift', 'deadlift', 'weight_kg', 120, 'reps', 3)
      )
    ),
    null
  ),
  (
    '00000000-0000-4000-8000-00000000000a',
    'cardio.saved',
    'seed-cardio-a-1',
    current_date - 2,
    now() - interval '2 days',
    jsonb_build_object('minutes', 25),
    now() - interval '2 days'
  ),
  (
    '00000000-0000-4000-8000-00000000000a',
    'food_day.updated',
    (current_date - 1)::text,
    current_date - 1,
    now() - interval '1 day',
    jsonb_build_object(
      'entry_count', 4,
      'meal_slots', 3,
      'protein_target_met', true
    ),
    null
  ),
  (
    '00000000-0000-4000-8000-00000000000b',
    'workout.saved',
    'seed-workout-b-1',
    current_date,
    now() - interval '3 hours',
    jsonb_build_object(
      'bodyweight_kg', 59.50,
      'sets_completed', 15,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'squat', 'weight_kg', 80, 'reps', 5),
        jsonb_build_object('lift', 'bench', 'weight_kg', 40, 'reps', 6),
        jsonb_build_object('lift', 'deadlift', 'weight_kg', 95, 'reps', 5)
      )
    ),
    null
  ),
  (
    '00000000-0000-4000-8000-00000000000b',
    'reaction.given',
    'seed-post-1',
    current_date - 3,
    now() - interval '3 days',
    jsonb_build_object('post_id', 'seed-post-1'),
    now() - interval '3 days'
  );
