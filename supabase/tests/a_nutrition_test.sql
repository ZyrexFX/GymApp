begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(54);

-- ---------------------------------------------------------------------------
-- Struktur
-- ---------------------------------------------------------------------------

select has_table('public', 'nutrition_targets', 'nutrition_targets ada');
select col_is_pk('public', 'nutrition_targets', 'id', 'nutrition_targets.id primary key');
select fk_ok(
  'public', 'nutrition_targets', 'user_id', 'public', 'profiles', 'id',
  'target ikut terhapus dengan profil'
);

select has_table('public', 'nutrition_preferences', 'nutrition_preferences ada');
select col_is_pk(
  'public', 'nutrition_preferences', 'user_id',
  'nutrition_preferences.user_id primary key'
);
select fk_ok(
  'public', 'nutrition_preferences', 'user_id', 'public', 'profiles', 'id',
  'preferensi ikut terhapus dengan profil'
);

select has_table('public', 'food_entries', 'food_entries ada');
select col_is_pk('public', 'food_entries', 'id', 'food_entries.id primary key');
select fk_ok(
  'public', 'food_entries', 'user_id', 'public', 'profiles', 'id',
  'entri ikut terhapus dengan profil'
);
select fk_ok(
  'public', 'food_entries', 'food_id', 'public', 'foods', 'id',
  'entri tetap ada saat makanan dihapus'
);

select is(
  (select relrowsecurity from pg_class where oid = 'public.nutrition_targets'::regclass),
  true,
  'RLS nutrition_targets aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.nutrition_preferences'::regclass),
  true,
  'RLS nutrition_preferences aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.food_entries'::regclass),
  true,
  'RLS food_entries aktif'
);

select has_function(
  'public', 'recalculate_nutrition_target', array['uuid', 'date'],
  'hitung ulang target ada'
);
select has_function(
  'public', 'set_hide_calories', array['boolean'],
  'simpan preferensi kalori ada'
);
select has_function(
  'public', 'save_food_entry',
  array['uuid', 'uuid', 'text', 'numeric', 'text', 'text', 'date', 'timestamptz'],
  'simpan entri makanan ada'
);
select has_function(
  'public', 'delete_food_entry', array['uuid', 'timestamptz'],
  'hapus entri makanan ada'
);

-- ---------------------------------------------------------------------------
-- Tiga pengguna uji.
-- ---------------------------------------------------------------------------

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-00000000a004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'nutrition-a@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'nutrition_a', 'locale', 'id', 'timezone', 'Asia/Jakarta')
  ),
  (
    '00000000-0000-4000-8000-00000000b004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'nutrition-b@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'nutrition_b', 'locale', 'en', 'timezone', 'Asia/Jakarta')
  ),
  (
    '00000000-0000-4000-8000-00000000c004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'nutrition-c@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'nutrition_c', 'locale', 'en', 'timezone', 'Asia/Jakarta')
  );

update public.profiles
set
  gender = 'male',
  birth_date = (current_date - interval '22 years')::date,
  height_cm = 170,
  activity_level = 'moderate',
  goal = 'maintenance',
  health_flags = false,
  health_consent_at = now() - interval '30 days',
  onboarded_at = now() - interval '30 days'
where id = '00000000-0000-4000-8000-00000000a004';

update public.profiles
set
  gender = 'female',
  birth_date = (current_date - interval '35 years')::date,
  height_cm = 165,
  activity_level = 'active',
  goal = 'maintenance',
  health_flags = false,
  health_consent_at = now() - interval '30 days',
  onboarded_at = now() - interval '30 days'
where id = '00000000-0000-4000-8000-00000000b004';

update public.profiles
set
  gender = 'female',
  birth_date = (current_date - interval '35 years')::date,
  height_cm = 160,
  activity_level = 'sedentary',
  goal = 'cutting',
  health_flags = false,
  health_consent_at = now() - interval '30 days',
  onboarded_at = now() - interval '30 days'
where id = '00000000-0000-4000-8000-00000000c004';

insert into public.body_weights (
  user_id, weight_kg, measured_at, local_date, recorded_at, source
)
values
  (
    '00000000-0000-4000-8000-00000000a004', 70.00,
    now() - interval '1 day', current_date, now() - interval '1 day', 'manual'
  ),
  (
    '00000000-0000-4000-8000-00000000b004', 60.40,
    now() - interval '1 day', current_date, now() - interval '1 day', 'manual'
  ),
  (
    '00000000-0000-4000-8000-00000000c004', 100.00,
    now() - interval '1 day', current_date, now() - interval '1 day', 'manual'
  );

-- ---------------------------------------------------------------------------
-- Target mengikuti contoh PRD: pria 22 tahun, 70 kg, 170 cm, sedang.
-- ---------------------------------------------------------------------------

select results_eq(
  $$
    select
      goal, weight_kg, age_years, bmi, protein_reference_kg,
      bmr_kcal, tdee_kcal, calories_kcal, protein_g, fat_g, carbs_g, clamped_to_bmr
    from public.nutrition_targets
    where user_id = '00000000-0000-4000-8000-00000000a004'
  $$,
  $$
    values (
      'maintenance'::text, 70.00::numeric, 22, 24.2::numeric, 70.00::numeric,
      1658, 2569, 2569, 126, 71, 357, false
    )
  $$,
  'target maintenance sama dengan contoh PRD'
);

update public.profiles
set goal = 'cutting'
where id = '00000000-0000-4000-8000-00000000a004';

select results_eq(
  $$
    select goal, calories_kcal, protein_g, fat_g, carbs_g
    from public.nutrition_targets
    where user_id = '00000000-0000-4000-8000-00000000a004'
  $$,
  $$ values ('cutting'::text, 2184, 140, 61, 269) $$,
  'target cutting sama dengan contoh PRD'
);

update public.profiles
set goal = 'bulking'
where id = '00000000-0000-4000-8000-00000000a004';

select results_eq(
  $$
    select goal, calories_kcal, protein_g, fat_g, carbs_g
    from public.nutrition_targets
    where user_id = '00000000-0000-4000-8000-00000000a004'
  $$,
  $$ values ('bulking'::text, 2826, 126, 79, 403) $$,
  'target bulking dihitung dari TDEE + 10%'
);

update public.profiles
set goal = 'maintenance'
where id = '00000000-0000-4000-8000-00000000a004';

insert into public.body_weights (
  user_id, weight_kg, measured_at, local_date, recorded_at, source
)
values (
  '00000000-0000-4000-8000-00000000a004', 68.00,
  now(), current_date, now(), 'manual'
);

select results_eq(
  $$
    select weight_kg, protein_g
    from public.nutrition_targets
    where user_id = '00000000-0000-4000-8000-00000000a004'
  $$,
  $$ values (68.00::numeric, 122) $$,
  'target dihitung ulang saat berat badan berubah'
);

select is(
  (select bool_and(calories_kcal >= bmr_kcal) from public.nutrition_targets),
  true,
  'target kalori tidak pernah di bawah BMR'
);

select results_eq(
  $$
    select bmi, protein_reference_kg, protein_g
    from public.nutrition_targets
    where user_id = '00000000-0000-4000-8000-00000000c004'
  $$,
  $$ values (39.1::numeric, 64.00::numeric, 128) $$,
  'protein memakai berat BMI 25 saat BMI 30 atau lebih'
);

update public.profiles
set health_flags = true
where id = '00000000-0000-4000-8000-00000000b004';

select is(
  (select count(*)::integer from public.nutrition_targets
    where user_id = '00000000-0000-4000-8000-00000000b004'),
  0,
  'target otomatis tidak dibuat saat health_flags aktif'
);

update public.profiles
set health_flags = false
where id = '00000000-0000-4000-8000-00000000b004';

select is(
  (select count(*)::integer from public.nutrition_targets
    where user_id = '00000000-0000-4000-8000-00000000b004'),
  1,
  'target kembali dibuat saat health_flags dimatikan'
);

update public.profiles
set birth_date = (current_date - interval '16 years')::date
where id = '00000000-0000-4000-8000-00000000b004';

select is(
  (select count(*)::integer from public.nutrition_targets
    where user_id = '00000000-0000-4000-8000-00000000b004'),
  0,
  'target otomatis tidak dibuat untuk usia di bawah 18'
);

update public.profiles
set birth_date = (current_date - interval '35 years')::date
where id = '00000000-0000-4000-8000-00000000b004';

select is(
  (select count(*)::integer from public.nutrition_targets
    where user_id = '00000000-0000-4000-8000-00000000b004'),
  1,
  'target kembali dibuat setelah usia memenuhi syarat'
);

-- ---------------------------------------------------------------------------
-- Pengguna A: preferensi dan penulisan diary.
-- ---------------------------------------------------------------------------

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a004","role":"authenticated"}';

select public.set_hide_calories(true);

select is(
  (select hide_calories from public.nutrition_preferences
    where user_id = '00000000-0000-4000-8000-00000000a004'),
  true,
  'pengguna bisa menyembunyikan angka kalori'
);

select throws_ok(
  $$
    insert into public.food_entries (
      user_id, source, meal_slot, name_en, quantity_g,
      kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
      kcal, protein_g, carbs_g, fat_g, fiber_g, local_date, recorded_at
    )
    values (
      '00000000-0000-4000-8000-00000000a004', 'usda', 'breakfast', 'Manual', 100,
      100, 1, 1, 1, 100, 1, 1, 1, 0, current_date, now()
    )
  $$,
  '42501', null,
  'klien tidak bisa menulis food_entries langsung'
);

-- ---------------------------------------------------------------------------
-- Pengguna B tidak melihat preferensi A.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b004","role":"authenticated"}';

select is(
  (select count(*)::integer from public.nutrition_preferences
    where user_id = '00000000-0000-4000-8000-00000000a004'),
  0,
  'pengguna B tidak melihat preferensi A'
);

-- ---------------------------------------------------------------------------
-- Kembali ke A: makanan sendiri dan entri diary.
-- ---------------------------------------------------------------------------

reset role;
insert into public.foods (
  id, source, source_ref, name_en, name_id,
  kcal, protein_g, carbs_g, fat_g, fiber_g,
  serving_grams, serving_label_en, serving_label_id, created_by
)
values (
  '00000000-0000-4000-8000-00000000c001',
  'custom', null, 'Protein shake', 'Susu protein',
  400, 90, 5, 5, 0,
  250, '1 scoop', '1 scoop',
  '00000000-0000-4000-8000-00000000a004'
);

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a004","role":"authenticated"}';

select lives_ok(
  $$
    select public.save_food_entry(
      '00000000-0000-4000-8000-00000000e001',
      '00000000-0000-4000-8000-00000000c001',
      'breakfast', 200, '1 scoop', '1 scoop', current_date, now()
    )
  $$,
  'pengguna A menyimpan entri pertama'
);

select results_eq(
  $$
    select source, name_en, name_id, quantity_g, kcal, protein_g, serving_label_en
    from public.food_entries
    where id = '00000000-0000-4000-8000-00000000e001'
  $$,
  $$
    values (
      'custom'::text, 'Protein shake'::text, 'Susu protein'::text,
      200.00::numeric, 800.00::numeric, 180.00::numeric, '1 scoop'::text
    )
  $$,
  'entri menyimpan salinan nama dan nilai gizi'
);

select results_eq(
  $$
    select payload->>'entry_count', payload->>'meal_slots', payload->>'protein_target_met'
    from public.activity_events
    where user_id = '00000000-0000-4000-8000-00000000a004'
      and type = 'food_day.updated'
      and local_date = current_date
    order by ctid desc
    limit 1
  $$,
  $$ values ('1'::text, '1'::text, 'true'::text) $$,
  'event pertama mencatat 1 entri, 1 waktu makan, protein tercapai'
);

select lives_ok(
  $$
    select public.save_food_entry(
      '00000000-0000-4000-8000-00000000e002',
      (select id from public.foods where source = 'usda' and source_ref = '171287'),
      'breakfast', 100, null, null, current_date, now()
    )
  $$,
  'pengguna A menyimpan entri kedua'
);

select results_eq(
  $$
    select payload->>'entry_count', payload->>'meal_slots', payload->>'protein_target_met'
    from public.activity_events
    where user_id = '00000000-0000-4000-8000-00000000a004'
      and type = 'food_day.updated'
      and local_date = current_date
    order by ctid desc
    limit 1
  $$,
  $$ values ('2'::text, '1'::text, 'true'::text) $$,
  'event kedua mencatat 2 entri pada 1 waktu makan'
);

select lives_ok(
  $$
    select public.save_food_entry(
      '00000000-0000-4000-8000-00000000e003',
      (select id from public.foods where source = 'usda' and source_ref = '168878'),
      'lunch', 200, null, null, current_date, now()
    )
  $$,
  'pengguna A menyimpan entri ketiga'
);

select results_eq(
  $$
    select payload->>'entry_count', payload->>'meal_slots', payload->>'protein_target_met'
    from public.activity_events
    where user_id = '00000000-0000-4000-8000-00000000a004'
      and type = 'food_day.updated'
      and local_date = current_date
    order by ctid desc
    limit 1
  $$,
  $$ values ('3'::text, '2'::text, 'true'::text) $$,
  'tiga entri pada dua waktu makan memenuhi log lengkap'
);

select lives_ok(
  $$
    select public.save_food_entry(
      '00000000-0000-4000-8000-00000000e001',
      null, 'breakfast', 50, null, null, current_date, now()
    )
  $$,
  'pengguna A mengubah porsi entri tanpa mengubah makanan'
);

select results_eq(
  $$
    select quantity_g, kcal, protein_g
    from public.food_entries
    where id = '00000000-0000-4000-8000-00000000e001'
  $$,
  $$ values (50.00::numeric, 200.00::numeric, 45.00::numeric) $$,
  'nilai gizi entri ikut dihitung ulang dari porsi baru'
);

select results_eq(
  $$
    select payload->>'entry_count', payload->>'meal_slots', payload->>'protein_target_met'
    from public.activity_events
    where user_id = '00000000-0000-4000-8000-00000000a004'
      and type = 'food_day.updated'
      and local_date = current_date
    order by ctid desc
    limit 1
  $$,
  $$ values ('3'::text, '2'::text, 'false'::text) $$,
  'event ikut berubah saat protein turun di bawah target'
);

select lives_ok(
  $$
    select public.save_food_entry(
      '00000000-0000-4000-8000-00000000e003',
      null, 'lunch', 200, null, null, current_date - 1, now()
    )
  $$,
  'pengguna A memindahkan entri ke tanggal lain'
);

select results_eq(
  $$
    select payload->>'entry_count', payload->>'meal_slots', payload->>'protein_target_met'
    from public.activity_events
    where user_id = '00000000-0000-4000-8000-00000000a004'
      and type = 'food_day.updated'
      and local_date = current_date - 1
    order by ctid desc
    limit 1
  $$,
  $$ values ('1'::text, '1'::text, 'false'::text) $$,
  'hari tujuan menerima event ringkasan baru'
);

select results_eq(
  $$
    select payload->>'entry_count', payload->>'meal_slots', payload->>'protein_target_met'
    from public.activity_events
    where user_id = '00000000-0000-4000-8000-00000000a004'
      and type = 'food_day.updated'
      and local_date = current_date
    order by ctid desc
    limit 1
  $$,
  $$ values ('2'::text, '1'::text, 'false'::text) $$,
  'hari asal menerima event ringkasan baru'
);

select lives_ok(
  $$
    select public.delete_food_entry(
      '00000000-0000-4000-8000-00000000e002', now()
    )
  $$,
  'pengguna A menghapus entri'
);

select results_eq(
  $$
    select payload->>'entry_count', payload->>'meal_slots', payload->>'protein_target_met'
    from public.activity_events
    where user_id = '00000000-0000-4000-8000-00000000a004'
      and type = 'food_day.updated'
      and local_date = current_date
    order by ctid desc
    limit 1
  $$,
  $$ values ('1'::text, '1'::text, 'false'::text) $$,
  'event setelah hapus mencatat sisa entri'
);

select throws_ok(
  $$
    select public.save_food_entry(
      null,
      (select id from public.foods where source = 'usda' limit 1),
      'brunch', 100, null, null, current_date, now()
    )
  $$,
  'P0001', 'invalid_meal_slot',
  'waktu makan di luar empat slot ditolak'
);

select throws_ok(
  $$
    select public.save_food_entry(
      null,
      (select id from public.foods where source = 'usda' limit 1),
      'breakfast', 0, null, null, current_date, now()
    )
  $$,
  'P0001', 'invalid_quantity',
  'porsi nol ditolak'
);

-- ---------------------------------------------------------------------------
-- Isolasi pengguna B.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b004","role":"authenticated"}';

select is(
  (select count(*)::integer from public.food_entries
    where user_id = '00000000-0000-4000-8000-00000000a004'),
  0,
  'pengguna B tidak melihat entri A'
);

select throws_ok(
  $$
    select public.save_food_entry(
      null, '00000000-0000-4000-8000-00000000c001',
      'breakfast', 100, null, null, current_date, now()
    )
  $$,
  'P0001', 'food_not_found',
  'pengguna B tidak bisa memakai makanan sendiri A'
);

select throws_ok(
  $$
    select public.save_food_entry(
      '00000000-0000-4000-8000-00000000e001',
      (select id from public.foods where source = 'usda' and source_ref = '171287'),
      'breakfast', 100, null, null, current_date, now()
    )
  $$,
  'P0001', 'food_entry_not_found',
  'pengguna B tidak bisa mengubah entri A'
);

select throws_ok(
  $$
    select public.delete_food_entry(
      '00000000-0000-4000-8000-00000000e001', now()
    )
  $$,
  'P0001', 'food_entry_not_found',
  'pengguna B tidak bisa menghapus entri A'
);

select lives_ok(
  $$
    select public.save_food_entry(
      '00000000-0000-4000-8000-00000000f001',
      (select id from public.foods where source = 'usda' and source_ref = '171287'),
      'breakfast', 100, null, null, current_date, now()
    )
  $$,
  'pengguna B menyimpan entri sendiri'
);

select is(
  (select count(*)::integer from public.food_entries
    where user_id = '00000000-0000-4000-8000-00000000b004'),
  1,
  'entri pengguna B tersimpan'
);

select results_eq(
  $$
    select payload->>'entry_count', payload->>'meal_slots', payload->>'protein_target_met'
    from public.activity_events
    where user_id = '00000000-0000-4000-8000-00000000b004'
      and type = 'food_day.updated'
      and local_date = current_date
    order by ctid desc
    limit 1
  $$,
  $$ values ('1'::text, '1'::text, 'false'::text) $$,
  'event pengguna B memakai target pengguna B'
);

reset role;

select * from finish();
rollback;
