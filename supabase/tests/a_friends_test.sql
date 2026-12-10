begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(93);

-- ---------------------------------------------------------------------------
-- Struktur
-- ---------------------------------------------------------------------------

select has_table('public', 'friendships', 'friendships ada');
select col_is_pk('public', 'friendships', 'id', 'friendships.id primary key');
select fk_ok(
  'public', 'friendships', 'user_a', 'public', 'profiles', 'id',
  'friendships.user_a mengacu profil'
);
select fk_ok(
  'public', 'friendships', 'user_b', 'public', 'profiles', 'id',
  'friendships.user_b mengacu profil'
);
select fk_ok(
  'public', 'friendships', 'requested_by', 'public', 'profiles', 'id',
  'friendships.requested_by mengacu profil'
);

select has_table('public', 'user_blocks', 'user_blocks ada');
select col_is_pk(
  'public', 'user_blocks', array['blocker_id', 'blocked_id'],
  'user_blocks primary key gabungan'
);
select fk_ok(
  'public', 'user_blocks', 'blocker_id', 'public', 'profiles', 'id',
  'user_blocks.blocker_id mengacu profil'
);
select fk_ok(
  'public', 'user_blocks', 'blocked_id', 'public', 'profiles', 'id',
  'user_blocks.blocked_id mengacu profil'
);

select is(
  (select relrowsecurity from pg_class where oid = 'public.friendships'::regclass),
  true,
  'RLS friendships aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.user_blocks'::regclass),
  true,
  'RLS user_blocks aktif'
);

select ok(
  has_table_privilege('authenticated', 'public.friendships', 'select'),
  'authenticated boleh membaca friendships'
);
select ok(
  not has_table_privilege('authenticated', 'public.friendships', 'insert'),
  'authenticated tidak boleh insert friendships langsung'
);
select ok(
  has_table_privilege('authenticated', 'public.user_blocks', 'select'),
  'authenticated boleh membaca user_blocks'
);
select ok(
  not has_table_privilege('authenticated', 'public.user_blocks', 'insert'),
  'authenticated tidak boleh insert user_blocks langsung'
);

select has_function('public', 'is_friend', array['uuid', 'uuid'], 'is_friend ada');
select has_function('public', 'is_blocked', array['uuid', 'uuid'], 'is_blocked ada');
select has_function('public', 'friend_state', array['uuid'], 'friend_state ada');
select has_function('public', 'search_profiles', array['text'], 'search_profiles ada');
select has_function('public', 'list_friends', array[]::text[], 'list_friends ada');
select has_function(
  'public', 'list_friend_requests', array[]::text[],
  'list_friend_requests ada'
);
select has_function(
  'public', 'list_blocked_users', array[]::text[],
  'list_blocked_users ada'
);
select has_function(
  'public', 'send_friend_request', array['uuid'],
  'send_friend_request ada'
);
select has_function(
  'public', 'respond_friend_request', array['uuid', 'boolean'],
  'respond_friend_request ada'
);
select has_function(
  'public', 'accept_friend_request', array['uuid'],
  'accept_friend_request ada'
);
select has_function(
  'public', 'decline_friend_request', array['uuid'],
  'decline_friend_request ada'
);
select has_function(
  'public', 'cancel_friend_request', array['uuid'],
  'cancel_friend_request ada'
);
select has_function('public', 'remove_friend', array['uuid'], 'remove_friend ada');
select has_function('public', 'block_user', array['uuid'], 'block_user ada');
select has_function('public', 'unblock_user', array['uuid'], 'unblock_user ada');

-- ---------------------------------------------------------------------------
-- Tiga pengguna uji.
-- ---------------------------------------------------------------------------

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-00000000a00f',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'friends-a@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'friends_a', 'locale', 'id', 'timezone', 'Asia/Jakarta')
  ),
  (
    '00000000-0000-4000-8000-00000000b00f',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'friends-b@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'friends_b', 'locale', 'en', 'timezone', 'Asia/Jakarta')
  ),
  (
    '00000000-0000-4000-8000-00000000c00f',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'friends-c@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'friends_c', 'locale', 'en', 'timezone', 'Asia/Jakarta')
  );

-- ---------------------------------------------------------------------------
-- Mulai sebagai pengguna A.
-- ---------------------------------------------------------------------------

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a00f","role":"authenticated"}';

select is(
  public.is_friend('00000000-0000-4000-8000-00000000a00f', '00000000-0000-4000-8000-00000000b00f'),
  false,
  'awalnya bukan teman'
);
select is(
  public.is_friend(null, '00000000-0000-4000-8000-00000000b00f'),
  false,
  'is_friend aman untuk input null'
);
select is(
  public.is_blocked('00000000-0000-4000-8000-00000000a00f', '00000000-0000-4000-8000-00000000a00f'),
  false,
  'tidak bisa memblokir diri sendiri'
);
select is(
  public.friend_state('00000000-0000-4000-8000-00000000b00f'),
  'none',
  'status awal none'
);

select is(
  (select count(*)::integer from public.search_profiles('friends_b')),
  1,
  'pencarian username menemukan satu profil'
);
select is(
  (select state from public.search_profiles('friends_b')),
  'none',
  'hasil pencarian membawa status none'
);
select is(
  (select count(*)::integer from public.search_profiles('fr')
    where user_id = '00000000-0000-4000-8000-00000000a00f'),
  0,
  'pencarian tidak memuat diri sendiri'
);
select is(
  (select count(*)::integer from public.search_profiles('a')),
  0,
  'pencarian minimal dua karakter'
);

select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000b00f'),
  'pending',
  'permintaan pertama menjadi pending'
);
select is(
  public.friend_state('00000000-0000-4000-8000-00000000b00f'),
  'pending_out',
  'pengirim melihat pending_out'
);
select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000b00f'),
  'pending',
  'permintaan ganda tidak membuat baris baru'
);
select is(
  (select count(*)::integer from public.list_friend_requests() where direction = 'out'),
  1,
  'daftar permintaan keluar berisi satu baris'
);
select is(
  public.respond_friend_request(
    (select id from public.friendships
      where user_a = '00000000-0000-4000-8000-00000000a00f'
        and user_b = '00000000-0000-4000-8000-00000000b00f'),
    true
  ),
  false,
  'pengirim tidak bisa menerima permintaannya sendiri'
);

-- ---------------------------------------------------------------------------
-- Sebagai pengguna C: bukan peserta, tidak boleh menerima.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000c00f","role":"authenticated"}';

select is(
  public.respond_friend_request(
    (select id from public.friendships
      where user_a = '00000000-0000-4000-8000-00000000a00f'
        and user_b = '00000000-0000-4000-8000-00000000b00f'),
    true
  ),
  false,
  'bukan peserta tidak bisa menerima permintaan'
);

-- ---------------------------------------------------------------------------
-- Sebagai pengguna B: terima permintaan.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b00f","role":"authenticated"}';

select is(
  public.friend_state('00000000-0000-4000-8000-00000000a00f'),
  'pending_in',
  'penerima melihat pending_in'
);
select is(
  (select count(*)::integer from public.list_friend_requests() where direction = 'in'),
  1,
  'daftar permintaan masuk berisi satu baris'
);
select is(
  public.respond_friend_request(
    (select id from public.friendships
      where user_a = '00000000-0000-4000-8000-00000000a00f'
        and user_b = '00000000-0000-4000-8000-00000000b00f'),
    true
  ),
  true,
  'penerima bisa menerima permintaan'
);

select is(
  public.is_friend('00000000-0000-4000-8000-00000000a00f', '00000000-0000-4000-8000-00000000b00f'),
  true,
  'is_friend true setelah diterima'
);
select is(
  public.is_friend('00000000-0000-4000-8000-00000000b00f', '00000000-0000-4000-8000-00000000a00f'),
  true,
  'is_friend simetris'
);
select is(
  public.friend_state('00000000-0000-4000-8000-00000000a00f'),
  'friend',
  'status menjadi friend'
);
select is(
  (select count(*)::integer from public.list_friends()
    where user_id = '00000000-0000-4000-8000-00000000a00f'),
  1,
  'daftar teman B memuat A'
);
select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000a00f'),
  'friend',
  'permintaan ke teman yang sudah ada ditolak halus'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a00f","role":"authenticated"}';

select is(
  (select username from public.list_friends()
    where user_id = '00000000-0000-4000-8000-00000000b00f'),
  'friends_b',
  'daftar teman A memuat username B'
);
select is(
  public.remove_friend('00000000-0000-4000-8000-00000000b00f'),
  true,
  'hapus teman berhasil'
);
select is(
  public.is_friend('00000000-0000-4000-8000-00000000a00f', '00000000-0000-4000-8000-00000000b00f'),
  false,
  'is_friend false setelah dihapus'
);
select is(
  public.remove_friend('00000000-0000-4000-8000-00000000b00f'),
  false,
  'hapus teman dua kali mengembalikan false'
);

select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000b00f'),
  'pending',
  'permintaan baru setelah hapus'
);
select is(
  public.cancel_friend_request('00000000-0000-4000-8000-00000000b00f'),
  true,
  'batalkan permintaan keluar'
);
select is(
  public.friend_state('00000000-0000-4000-8000-00000000b00f'),
  'none',
  'status kembali none setelah batal'
);

select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000b00f'),
  'pending',
  'kirim ulang sebelum menerima'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b00f","role":"authenticated"}';

select is(
  public.accept_friend_request('00000000-0000-4000-8000-00000000a00f'),
  true,
  'terima permintaan lewat id pengguna'
);
select is(
  public.is_friend('00000000-0000-4000-8000-00000000a00f', '00000000-0000-4000-8000-00000000b00f'),
  true,
  'pertemanan terbentuk setelah menerima'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a00f","role":"authenticated"}';

select is(
  public.remove_friend('00000000-0000-4000-8000-00000000b00f'),
  true,
  'hapus teman setelah menerima'
);
select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000b00f'),
  'pending',
  'kirim permintaan untuk ditolak'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b00f","role":"authenticated"}';

select is(
  public.decline_friend_request('00000000-0000-4000-8000-00000000a00f'),
  true,
  'tolak permintaan lewat id pengguna'
);
select is(
  public.friend_state('00000000-0000-4000-8000-00000000a00f'),
  'none',
  'status none setelah ditolak'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a00f","role":"authenticated"}';

select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000b00f'),
  'pending',
  'kirim ulang sebelum permintaan balik'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b00f","role":"authenticated"}';

select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000a00f'),
  'accepted',
  'permintaan balik otomatis diterima'
);
select is(
  public.is_friend('00000000-0000-4000-8000-00000000a00f', '00000000-0000-4000-8000-00000000b00f'),
  true,
  'pertemanan terbentuk dari permintaan balik'
);

-- ---------------------------------------------------------------------------
-- Blokir.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a00f","role":"authenticated"}';

select is(
  public.block_user('00000000-0000-4000-8000-00000000c00f'),
  true,
  'blokir pengguna C'
);
select is(
  public.is_blocked('00000000-0000-4000-8000-00000000a00f', '00000000-0000-4000-8000-00000000c00f'),
  true,
  'is_blocked true untuk pemblokir'
);
select is(
  public.is_blocked('00000000-0000-4000-8000-00000000c00f', '00000000-0000-4000-8000-00000000a00f'),
  true,
  'is_blocked simetris'
);
select is(
  public.friend_state('00000000-0000-4000-8000-00000000c00f'),
  'blocked',
  'pemblokir melihat status blocked'
);
select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000c00f'),
  'blocked',
  'permintaan ke pengguna yang diblokir ditolak'
);
select is(
  (select count(*)::integer from public.search_profiles('friends_c')),
  0,
  'profil yang diblokir hilang dari pencarian'
);
select is(
  (select count(*)::integer from public.list_blocked_users()
    where user_id = '00000000-0000-4000-8000-00000000c00f'),
  1,
  'daftar blokir memuat pengguna C'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000c00f","role":"authenticated"}';

select is(
  public.friend_state('00000000-0000-4000-8000-00000000a00f'),
  'none',
  'pihak yang diblokir tidak melihat status blocked'
);
select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000a00f'),
  'blocked',
  'pihak yang diblokir tetap tidak bisa mengirim permintaan'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a00f","role":"authenticated"}';

select is(
  public.unblock_user('00000000-0000-4000-8000-00000000c00f'),
  true,
  'buka blokir C'
);
select is(
  public.is_blocked('00000000-0000-4000-8000-00000000a00f', '00000000-0000-4000-8000-00000000c00f'),
  false,
  'is_blocked false setelah dibuka'
);

select is(
  public.block_user('00000000-0000-4000-8000-00000000b00f'),
  true,
  'blokir teman yang sedang berteman'
);
select is(
  public.is_friend('00000000-0000-4000-8000-00000000a00f', '00000000-0000-4000-8000-00000000b00f'),
  false,
  'blokir memutus pertemanan'
);
select is(
  (select count(*)::integer from public.list_friends()),
  0,
  'daftar teman kosong setelah blokir'
);

-- ---------------------------------------------------------------------------
-- RLS: A tidak boleh membaca pertemanan B-C.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b00f","role":"authenticated"}';

select is(
  public.send_friend_request('00000000-0000-4000-8000-00000000c00f'),
  'pending',
  'B mengirim permintaan ke C'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000c00f","role":"authenticated"}';

select is(
  public.respond_friend_request(
    (select friendship_id from public.list_friend_requests() where direction = 'in'),
    true
  ),
  true,
  'C menerima permintaan B'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000b00f","role":"authenticated"}';

select is(
  (select count(*)::integer from public.friendships),
  1,
  'B hanya melihat barisnya sendiri'
);

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a00f","role":"authenticated"}';

select is(
  (select count(*)::integer from public.friendships),
  0,
  'A tidak bisa membaca pertemanan B-C'
);

select throws_ok(
  $$insert into public.friendships (user_a, user_b, requested_by)
    values (
      '00000000-0000-4000-8000-00000000a00f',
      '00000000-0000-4000-8000-00000000b00f',
      '00000000-0000-4000-8000-00000000a00f'
    )$$,
  '42501',
  null::text,
  'insert langsung ke friendships ditolak'
);

-- ---------------------------------------------------------------------------
-- Constraint tabel.
-- ---------------------------------------------------------------------------

reset role;

select throws_ok(
  $$insert into public.friendships (user_a, user_b, requested_by)
    values (
      '00000000-0000-4000-8000-00000000c00f',
      '00000000-0000-4000-8000-00000000b00f',
      '00000000-0000-4000-8000-00000000b00f'
    )$$,
  '23514',
  null::text,
  'pasangan harus urut user_a < user_b'
);

select throws_ok(
  $$insert into public.friendships (user_a, user_b, requested_by)
    values (
      '00000000-0000-4000-8000-00000000b00f',
      '00000000-0000-4000-8000-00000000c00f',
      '00000000-0000-4000-8000-00000000a00f'
    )$$,
  '23514',
  null::text,
  'requested_by harus salah satu peserta'
);

select throws_ok(
  $$insert into public.friendships (user_a, user_b, requested_by, status, responded_at)
    values (
      '00000000-0000-4000-8000-00000000b00f',
      '00000000-0000-4000-8000-00000000c00f',
      '00000000-0000-4000-8000-00000000b00f',
      'accepted',
      null
    )$$,
  '23514',
  null::text,
  'status accepted wajib punya responded_at'
);

select throws_ok(
  $$insert into public.user_blocks (blocker_id, blocked_id)
    values (
      '00000000-0000-4000-8000-00000000a00f',
      '00000000-0000-4000-8000-00000000a00f'
    )$$,
  '23514',
  null::text,
  'tidak bisa memblokir diri sendiri'
);

-- ---------------------------------------------------------------------------
-- Buang blokir yang tersisa supaya data bersih.
-- ---------------------------------------------------------------------------

reset role;
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-4000-8000-00000000a00f","role":"authenticated"}';

select is(
  public.unblock_user('00000000-0000-4000-8000-00000000b00f'),
  true,
  'buka blokir B di akhir uji'
);

reset role;

select * from finish();
rollback;
