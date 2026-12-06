begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(22);

select has_table('public', 'profiles', 'profiles ada');
select has_table('public', 'body_weights', 'body_weights ada');
select has_table('public', 'activity_events', 'activity_events ada');
select has_view('public', 'public_profile_cards', 'kartu profil publik ada');

select col_is_pk('public', 'profiles', 'id', 'profiles.id primary key');
select col_is_pk('public', 'body_weights', 'id', 'body_weights.id primary key');
select fk_ok('public', 'body_weights', 'user_id', 'public', 'profiles', 'id', 'body weight ikut terhapus dengan profil');
select fk_ok('public', 'activity_events', 'user_id', 'public', 'profiles', 'id', 'event ikut terhapus dengan profil');

select is(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  true,
  'RLS profiles aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.body_weights'::regclass),
  true,
  'RLS body_weights aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.activity_events'::regclass),
  true,
  'RLS activity_events aktif'
);

select has_function('public', 'handle_new_user', 'trigger profil ada');
select has_function('public', 'is_friend', array['uuid', 'uuid'], 'stub is_friend ada');
select has_function('public', 'is_blocked', array['uuid', 'uuid'], 'stub is_blocked ada');
select has_function('public', 'delete_my_account', 'hapus akun ada');
select has_function('public', 'ensure_my_profile', 'jaring pengaman profil ada');
select has_function(
  'public', 'complete_onboarding',
  array['text', 'date', 'numeric', 'numeric', 'text', 'text', 'text', 'boolean', 'boolean', 'date', 'timestamptz'],
  'simpan onboarding atomik ada'
);

select is(public.is_username_available('ab'), false, 'username terlalu pendek ditolak');
select is(public.is_username_available('calon_pengguna'), true, 'username valid tersedia');

-- Trigger pendaftaran, event berat badan, dan cascade hapus akun.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
)
values (
  '00000000-0000-4000-8000-00000000f00d',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated',
  'foundation-test@gymapp.local',
  extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
  now(),
  jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
  jsonb_build_object('username', 'foundation_test', 'locale', 'id', 'timezone', 'Asia/Jakarta')
);

insert into public.body_weights (user_id, weight_kg, local_date, recorded_at)
values (
  '00000000-0000-4000-8000-00000000f00d',
  70.00,
  current_date,
  now()
);

select is(
  (select count(*)::integer from public.profiles where id = '00000000-0000-4000-8000-00000000f00d'),
  1,
  'signup membuat profil'
);
select is(
  (select count(*)::integer from public.activity_events
    where user_id = '00000000-0000-4000-8000-00000000f00d' and type = 'weight.logged'),
  1,
  'berat badan menulis event weight.logged'
);

delete from auth.users where id = '00000000-0000-4000-8000-00000000f00d';

select is(
  (select count(*)::integer from public.profiles where id = '00000000-0000-4000-8000-00000000f00d'),
  0,
  'hapus akun menghapus profil'
);

select * from finish();
rollback;
