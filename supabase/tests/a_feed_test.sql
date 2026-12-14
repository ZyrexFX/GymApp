begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(81);

-- ---------------------------------------------------------------------------
-- Struktur
-- ---------------------------------------------------------------------------

select has_table('public', 'posts', 'posts ada');
select has_table('public', 'reactions', 'reactions ada');
select has_table('public', 'comments', 'comments ada');
select has_table('public', 'reports', 'reports ada');
select has_table('public', 'content_filter_terms', 'content_filter_terms ada');

select col_is_pk('public', 'posts', 'id', 'posts.id primary key');
select fk_ok(
  'public', 'posts', 'author_id', 'public', 'profiles', 'id',
  'posts.author_id mengacu profil'
);
select fk_ok(
  'public', 'posts', 'workout_session_id', 'public', 'workout_sessions', 'id',
  'posts.workout_session_id mengacu sesi'
);
select col_is_unique('public', 'reactions', array['post_id', 'user_id'], 'reaksi unik per pengguna per post');
select has_index('public', 'reactions', 'reactions_post_idx', 'index reaksi per post');
select has_index('public', 'comments', 'comments_post_idx', 'index komentar per post');

select is(
  (select relrowsecurity from pg_class where oid = 'public.posts'::regclass),
  true,
  'RLS posts aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.reactions'::regclass),
  true,
  'RLS reactions aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.comments'::regclass),
  true,
  'RLS comments aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.reports'::regclass),
  true,
  'RLS reports aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.content_filter_terms'::regclass),
  true,
  'RLS content_filter_terms aktif'
);

select ok(
  has_table_privilege('authenticated', 'public.posts', 'select'),
  'authenticated boleh membaca posts'
);
select ok(
  not has_table_privilege('authenticated', 'public.posts', 'insert'),
  'authenticated tidak boleh insert posts langsung'
);
select ok(
  not has_table_privilege('authenticated', 'public.reactions', 'insert'),
  'authenticated tidak boleh insert reactions langsung'
);
select ok(
  not has_table_privilege('authenticated', 'public.comments', 'insert'),
  'authenticated tidak boleh insert comments langsung'
);
select ok(
  not has_table_privilege('authenticated', 'public.reports', 'insert'),
  'authenticated tidak boleh insert reports langsung'
);

select has_function(
  'public', 'post_is_visible', array['uuid', 'uuid'],
  'post_is_visible ada'
);
select has_function(
  'public', 'create_post', array['text', 'text', 'text', 'uuid'],
  'create_post ada'
);
select has_function('public', 'delete_post', array['uuid'], 'delete_post ada');
select has_function(
  'public', 'toggle_post_reaction', array['uuid'],
  'toggle_post_reaction ada'
);
select has_function(
  'public', 'add_post_comment', array['uuid', 'text'],
  'add_post_comment ada'
);
select has_function(
  'public', 'delete_post_comment', array['uuid'],
  'delete_post_comment ada'
);
select has_function(
  'public', 'report_content', array['text', 'uuid', 'text', 'text'],
  'report_content ada'
);
select has_function(
  'public', 'list_feed', array['integer', 'timestamptz', 'uuid', 'uuid'],
  'list_feed ada'
);
select has_function(
  'public', 'list_post_comments', array['uuid', 'integer'],
  'list_post_comments ada'
);

select is(
  (select count(*)::integer from storage.buckets where id = 'post-photos'),
  1,
  'bucket post-photos ada'
);

-- ---------------------------------------------------------------------------
-- Pengguna uji.
-- ---------------------------------------------------------------------------

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-00000000f00a',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'feed-a@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'feed_a', 'locale', 'id', 'timezone', 'Asia/Jakarta')
  ),
  (
    '00000000-0000-4000-8000-00000000f00b',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'feed-b@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'feed_b', 'locale', 'en', 'timezone', 'Asia/Jakarta')
  ),
  (
    '00000000-0000-4000-8000-00000000f00c',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'feed-c@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'feed_c', 'locale', 'en', 'timezone', 'Asia/Jakarta')
  );

-- Sesi latihan untuk ringkasan server.
insert into public.workout_sessions (
  id, user_id, name, local_date, performed_at, recorded_at
)
values (
  '00000000-0000-4000-8000-00000000f101',
  '00000000-0000-4000-8000-00000000f00a',
  'Leg day',
  current_date,
  now(),
  now()
);

insert into public.workout_sets (session_id, exercise_id, position, weight_kg, reps)
select
  '00000000-0000-4000-8000-00000000f101',
  e.id,
  v.position,
  v.weight_kg,
  v.reps
from (values
  ('back_squat', 1, 100, 5),
  ('back_squat', 2, 100, 5),
  ('bench_press', 3, 60, 8)
) as v(slug, position, weight_kg, reps)
join public.exercises e on e.slug = v.slug;

-- ---------------------------------------------------------------------------
-- Sebagai A: membuat post.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000f00a","role":"authenticated"}';

select is(
  public.post_is_visible(null, '00000000-0000-4000-8000-00000000f00a'),
  false,
  'post_is_visible aman untuk post null'
);

select isnt(
  public.create_post('Leg day selesai', 'friends'),
  null,
  'A bisa membuat post teman'
);
select is(
  (select caption from public.posts
    where author_id = '00000000-0000-4000-8000-00000000f00a'
    order by created_at limit 1),
  'Leg day selesai',
  'caption tersimpan'
);
select is(
  (select visibility from public.posts
    where caption = 'Leg day selesai'),
  'friends',
  'visibilitas default teman'
);
select is(
  (select count(*)::integer from public.list_feed()),
  1,
  'A melihat post sendiri di feed'
);
select is(
  (select mine from public.list_feed() where caption = 'Leg day selesai'),
  true,
  'post A ditandai mine'
);

select isnt(
  public.create_post('Hanya untukku', 'private'),
  null,
  'A bisa membuat post privat'
);

select isnt(
  public.create_post('Sesi pagi', 'friends', null, '00000000-0000-4000-8000-00000000f101'),
  null,
  'A bisa membuat post dengan ringkasan sesi'
);
select is(
  (select (summary ->> 'set_count')::integer from public.posts
    where caption = 'Sesi pagi'),
  3,
  'ringkasan menghitung tiga set selesai'
);
select is(
  (select (summary ->> 'exercise_count')::integer from public.posts
    where caption = 'Sesi pagi'),
  2,
  'ringkasan menghitung dua latihan'
);
select is(
  (select (summary ->> 'total_volume_kg')::numeric from public.posts
    where caption = 'Sesi pagi'),
  1480::numeric,
  'ringkasan menghitung volume total'
);

select throws_ok(
  $$ select public.create_post('isi dengan shit') $$,
  'P0001',
  'content_blocked',
  'caption dengan kata terlarang ditolak'
);
select throws_ok(
  $$ select public.create_post('') $$,
  'P0001',
  'post_empty',
  'post kosong ditolak'
);
select throws_ok(
  $$ select public.create_post('tes', 'public') $$,
  'P0001',
  'invalid_visibility',
  'visibilitas tidak dikenal ditolak'
);
select throws_ok(
  $$ select public.create_post('tes', 'friends', null, '00000000-0000-4000-8000-00000000f999') $$,
  'P0001',
  'session_not_found',
  'sesi milik orang lain atau tidak ada ditolak'
);

-- ---------------------------------------------------------------------------
-- Sebagai B: bukan teman belum bisa melihat.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000f00b","role":"authenticated"}';

select is(
  (select count(*)::integer from public.list_feed()),
  0,
  'B belum berteman tidak melihat post'
);
select is(
  (select count(*)::integer from public.posts),
  0,
  'RLS posts menyembunyikan post dari bukan teman'
);
select is(
  public.post_is_visible(
    (select id from public.posts where caption = 'Leg day selesai'),
    '00000000-0000-4000-8000-00000000f00b'
  ),
  false,
  'post_is_visible false untuk bukan teman'
);
select throws_ok(
  $$ select public.toggle_post_reaction(
    (select id from public.posts where caption = 'Leg day selesai')
  ) $$,
  'P0001',
  'post_not_found',
  'bukan teman tidak bisa memberi reaksi'
);
select throws_ok(
  $$ select public.add_post_comment(
    (select id from public.posts where caption = 'Leg day selesai'),
    'halo'
  ) $$,
  'P0001',
  'post_not_found',
  'bukan teman tidak bisa berkomentar'
);

-- B meminta berteman, A menerima.
select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000f00a'),
  'pending',
  'B mengirim permintaan pertemanan'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000f00a","role":"authenticated"}';

select is(
  public.accept_friend_request('00000000-0000-4000-8000-00000000f00b'),
  true,
  'A menerima permintaan B'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000f00b","role":"authenticated"}';

select is(
  (select count(*)::integer from public.list_feed()),
  2,
  'B melihat dua post teman setelah berteman'
);
select is(
  (select count(*)::integer from public.list_feed() where caption = 'Hanya untukku'),
  0,
  'post privat tidak terlihat teman'
);
select is(
  (select count(*)::integer from public.posts),
  2,
  'RLS posts membuka post teman'
);

select is(
  public.toggle_post_reaction(
    (select id from public.posts where caption = 'Leg day selesai')
  ),
  true,
  'B memberi reaksi'
);
select is(
  public.toggle_post_reaction(
    (select id from public.posts where caption = 'Leg day selesai')
  ),
  false,
  'reaksi kedua melepas reaksi'
);
select is(
  public.toggle_post_reaction(
    (select id from public.posts where caption = 'Leg day selesai')
  ),
  true,
  'reaksi ketiga menambah lagi'
);
select is(
  (
    select count(*)::integer
    from public.activity_events e
    where e.user_id = '00000000-0000-4000-8000-00000000f00b'
      and e.type = 'reaction.given'
  ),
  1,
  'event reaction.given hanya ditulis sekali per post'
);
select is(
  (select reaction_count from public.list_feed()
    where caption = 'Leg day selesai'),
  1,
  'hitungan reaksi di feed benar'
);

select isnt(
  public.add_post_comment(
    (select id from public.posts where caption = 'Leg day selesai'),
    'Mantap!'
  ),
  null,
  'B bisa berkomentar'
);
select is(
  (select count(*)::integer from public.list_post_comments(
    (select id from public.posts where caption = 'Leg day selesai')
  )),
  1,
  'komentar tampil di daftar'
);
select is(
  (select mine from public.list_post_comments(
    (select id from public.posts where caption = 'Leg day selesai')
  )),
  true,
  'komentar B ditandai mine'
);
select throws_ok(
  $$ select public.add_post_comment(
    (select id from public.posts where caption = 'Leg day selesai'),
    'fuck this'
  ) $$,
  'P0001',
  'content_blocked',
  'komentar dengan kata terlarang ditolak'
);

select isnt(
  public.report_content(
    'post',
    (select id from public.posts where caption = 'Leg day selesai'),
    'spam',
    'Promosi berulang'
  ),
  null,
  'B bisa melaporkan post'
);
select is(
  (select count(*)::integer from public.reports),
  1,
  'B melihat laporannya sendiri'
);

-- ---------------------------------------------------------------------------
-- Sebagai C: bukan teman.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000f00c","role":"authenticated"}';

select is(
  (select count(*)::integer from public.list_feed()),
  0,
  'C bukan teman tidak melihat post'
);
select is(
  (select count(*)::integer from public.reports),
  0,
  'C tidak bisa membaca laporan B'
);
select throws_ok(
  $$ select public.report_content(
    'post',
    (select id from public.posts where caption = 'Leg day selesai'),
    'spam'
  ) $$,
  'P0001',
  'target_not_found',
  'C tidak bisa melaporkan post yang tidak terlihat'
);
select throws_ok(
  $$ select public.delete_post(
    (select id from public.posts where caption = 'Leg day selesai')
  ) $$,
  'P0001',
  'post_not_found',
  'C tidak bisa menghapus post orang lain'
);

-- ---------------------------------------------------------------------------
-- Blokir memutus akses feed.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000f00b","role":"authenticated"}';

select is(
  public.block_user('00000000-0000-4000-8000-00000000f00a'),
  true,
  'B memblokir A'
);
select is(
  (select count(*)::integer from public.list_feed()),
  0,
  'feed B kosong setelah blokir'
);
select is(
  (select count(*)::integer from public.posts),
  0,
  'RLS posts menyembunyikan post pihak yang diblokir'
);
select is(
  public.post_is_visible(
    (select id from public.posts where caption = 'Leg day selesai'),
    '00000000-0000-4000-8000-00000000f00b'
  ),
  false,
  'post_is_visible false setelah blokir'
);
select throws_ok(
  $$ select public.toggle_post_reaction(
    (select id from public.posts where caption = 'Leg day selesai')
  ) $$,
  'P0001',
  'post_not_found',
  'reaksi ditolak setelah blokir'
);

-- ---------------------------------------------------------------------------
-- Penulis tetap bisa mengelola post sendiri.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000f00a","role":"authenticated"}';

select is(
  (select count(*)::integer from public.list_feed()),
  3,
  'A tetap melihat semua post miliknya'
);

select is(
  public.delete_post(
    (select id from public.posts where caption = 'Leg day selesai')
  ),
  null,
  'A menghapus post tanpa foto'
);
select is(
  (select count(*)::integer from public.posts where caption = 'Leg day selesai'),
  0,
  'post terhapus'
);
select is(
  (select count(*)::integer from public.comments),
  0,
  'komentar ikut terhapus'
);
select is(
  (select count(*)::integer from public.reactions),
  0,
  'reaksi ikut terhapus'
);

select * from finish();
rollback;
