begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(42);

-- ---------------------------------------------------------------------------
-- Struktur
-- ---------------------------------------------------------------------------

select has_table('public', 'foods', 'foods ada');
select col_is_pk('public', 'foods', 'id', 'foods.id primary key');
select fk_ok(
  'public', 'foods', 'created_by', 'public', 'profiles', 'id',
  'makanan sendiri ikut terhapus dengan profil'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.foods'::regclass),
  true,
  'RLS foods aktif'
);

select has_function(
  'public', 'search_foods', array['text', 'integer'],
  'pencarian makanan ada'
);
select has_function(
  'public', 'search_foods_filtered', array['text', 'integer', 'text'],
  'pencarian makanan dengan filter sumber ada'
);
select has_function(
  'public', 'create_custom_food',
  array['text', 'text', 'numeric', 'numeric', 'numeric', 'numeric', 'numeric', 'numeric', 'text', 'text'],
  'buat makanan sendiri ada'
);
select has_function(
  'public', 'delete_custom_food', array['uuid'],
  'hapus makanan sendiri ada'
);

select is(
  (select count(*)::integer from public.foods where source = 'usda'),
  7,
  'tujuh sampel USDA tersedia'
);
select is(
  (select count(*)::integer from public.foods where source = 'recipe'),
  8,
  'delapan sampel resep Indonesia tersedia'
);
select is(
  (select count(*)::integer from public.foods where source = 'openfoodfacts'),
  23,
  'dua puluh tiga sampel Open Food Facts tersedia'
);
select is(
  (select count(*)::integer from public.foods where source = 'custom'),
  0,
  'belum ada makanan sendiri'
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
    '00000000-0000-4000-8000-00000000a003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'food-a@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'food_a', 'locale', 'id', 'timezone', 'Asia/Jakarta')
  ),
  (
    '00000000-0000-4000-8000-00000000b003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'food-b@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'food_b', 'locale', 'en', 'timezone', 'Asia/Jakarta')
  );

-- ---------------------------------------------------------------------------
-- Pengguna A: baca katalog dan cari dua bahasa.
-- ---------------------------------------------------------------------------

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a003","role":"authenticated"}';

select throws_ok(
  $$
    insert into public.foods (
      source, source_ref, name_en, name_id, kcal, protein_g, carbs_g, fat_g
    )
    values ('usda', 'manual', 'Manual', 'Manual', 100, 1, 1, 1)
  $$,
  '42501', null,
  'klien tidak bisa menulis katalog langsung'
);

select is(
  (select count(*)::integer from public.search_foods('', 50)),
  38,
  'kueri kosong mengembalikan semua katalog'
);

select is(
  (select count(*)::integer from public.search_foods('chicken')),
  5,
  'pencarian nama Inggris menemukan hidangan ayam'
);

select is(
  (select name_id from public.search_foods('chicken breast') where source = 'usda'),
  'Dada ayam tanpa kulit, mentah',
  'nama Indonesia ikut dikembalikan'
);

select is(
  (select count(*)::integer from public.search_foods('nasi')),
  2,
  'pencarian nama Indonesia menemukan nasi putih dan nasi goreng'
);

select is(
  (select count(*)::integer from public.search_foods('nasi') where source = 'recipe'),
  1,
  'resep Indonesia ikut dalam hasil'
);

select is(
  (select name_en from public.search_foods('171077')),
  'Chicken breast, skinless, raw',
  'ID FDC bisa dipakai untuk mencari'
);

select is(
  (select count(*)::integer from public.search_foods('ALMOND')),
  2,
  'pencarian tidak membedakan huruf besar kecil'
);

select is(
  (select count(*)::integer from public.search_foods_filtered('', 50, 'openfoodfacts')),
  23,
  'filter sumber Open Food Facts hanya mengembalikan barisnya'
);

select is(
  (select count(*)::integer from public.search_foods_filtered('chicken', 50, 'usda')),
  1,
  'filter sumber USDA menyaring hasil pencarian'
);

select is(
  (select name_en from public.search_foods('3168930003632')),
  'Quaker Oats, rolled oats',
  'barcode Open Food Facts bisa dipakai untuk mencari'
);

select is(
  (select count(*)::integer from public.search_foods('', 3)),
  3,
  'batas hasil dihormati'
);

select is(
  (select count(*)::integer from public.foods where source = 'custom'),
  0,
  'pengguna A belum punya makanan sendiri'
);

-- ---------------------------------------------------------------------------
-- Pengguna A: buat makanan sendiri dan cari.
-- ---------------------------------------------------------------------------

select lives_ok(
  $$
    select public.create_custom_food(
      '', 'Tempe buatan rumah',
      190, 20.00, 9.00, 10.00, 4.50,
      100, '', '1 porsi'
    )
  $$,
  'pengguna A membuat makanan sendiri'
);

select is(
  (select name_id from public.foods
    where source = 'custom'
      and created_by = '00000000-0000-4000-8000-00000000a003'),
  'Tempe buatan rumah',
  'nama Indonesia makanan sendiri tersimpan'
);

select is(
  (select name_en from public.foods
    where source = 'custom'
      and created_by = '00000000-0000-4000-8000-00000000a003'),
  '',
  'nama Inggris boleh kosong dan diganti saat tampil'
);

select is(
  (select count(*)::integer from public.search_foods('tempe buatan')),
  1,
  'makanan sendiri muncul pada pencarian pemilik'
);

select is(
  (select count(*)::integer from public.search_foods('tempe buatan') where source = 'custom'),
  1,
  'hasil makanan sendiri ditandai source custom'
);

select throws_ok(
  $$
    select public.create_custom_food(
      '', '', 100, 1, 1, 1, 0, null, null, null
    )
  $$,
  'P0001', 'food_name_required',
  'makanan tanpa nama ditolak'
);

select throws_ok(
  $$
    select public.create_custom_food(
      'Too dense', '', 1001, 1, 1, 1, 0, null, null, null
    )
  $$,
  'P0001', 'invalid_kcal',
  'kalori di atas 1000 ditolak'
);

select throws_ok(
  $$
    select public.create_custom_food(
      'Negative macro', '', 100, -1, 1, 1, 0, null, null, null
    )
  $$,
  'P0001', 'invalid_macros',
  'makro negatif ditolak'
);

select throws_ok(
  $$
    select public.create_custom_food(
      'Bad serving', '', 100, 1, 1, 1, 0, 0, null, null
    )
  $$,
  'P0001', 'invalid_serving',
  'porsi nol ditolak'
);

-- ---------------------------------------------------------------------------
-- Pengguna B: katalog tetap terlihat, makanan sendiri A tidak.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b003","role":"authenticated"}';

select is(
  (select count(*)::integer from public.search_foods('', 50)),
  38,
  'pengguna B melihat katalog yang sama'
);

select is(
  (select count(*)::integer from public.search_foods_filtered('', 50, 'custom')),
  0,
  'pengguna B tidak melihat makanan sendiri lewat filter sumber'
);

select is(
  (select count(*)::integer from public.search_foods('tempe buatan')),
  0,
  'pengguna B tidak melihat makanan sendiri A'
);

select throws_ok(
  $$
    select public.delete_custom_food(
      (select id from public.foods where name_id = 'Tempe buatan rumah')
    )
  $$,
  'P0001', 'food_required',
  'pengguna B tidak bisa menghapus makanan yang tidak terlihat'
);

select throws_ok(
  $$
    select public.delete_custom_food(
      (select id from public.foods where source = 'usda' limit 1)
    )
  $$,
  'P0001', 'food_not_found',
  'baris katalog tidak bisa dihapus pengguna'
);

-- ---------------------------------------------------------------------------
-- Pengguna A: hapus makanan sendiri.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a003","role":"authenticated"}';

select lives_ok(
  $$
    select public.delete_custom_food(
      (select id from public.foods where name_id = 'Tempe buatan rumah')
    )
  $$,
  'pemilik bisa menghapus makanan sendiri'
);

select is(
  (select count(*)::integer from public.foods where source = 'custom'),
  0,
  'makanan sendiri hilang setelah dihapus'
);

select is(
  (select count(*)::integer from public.search_foods('tempe buatan')),
  0,
  'makanan sendiri hilang dari pencarian'
);

reset role;

select * from finish();
rollback;
