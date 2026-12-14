begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(145);

-- ---------------------------------------------------------------------------
-- Struktur tabel rank.
-- ---------------------------------------------------------------------------

select has_table('public', 'rank_thresholds', 'rank_thresholds ada');
select has_table('public', 'lift_records', 'lift_records ada');
select has_table('public', 'rank_sources', 'rank_sources ada');
select has_table('public', 'rank_event_log', 'rank_event_log ada');
select has_table('public', 'rank_summary', 'rank_summary ada');

select col_is_pk(
  'public', 'rank_thresholds', array['gender', 'lift', 'tier'],
  'rank_thresholds primary key gabungan'
);
select col_is_pk('public', 'lift_records', 'id', 'lift_records.id primary key');
select col_is_pk(
  'public', 'rank_sources', array['user_id', 'source_id'],
  'rank_sources primary key gabungan'
);
select col_is_pk('public', 'rank_event_log', 'event_id', 'rank_event_log.event_id primary key');
select col_is_pk(
  'public', 'rank_summary', array['user_id', 'lift'],
  'rank_summary primary key gabungan'
);

select fk_ok(
  'public', 'lift_records', 'user_id', 'public', 'profiles', 'id',
  'lift_records ikut terhapus dengan profil'
);
select fk_ok(
  'public', 'lift_records', 'event_id', 'public', 'activity_events', 'id',
  'lift_records menunjuk event sumber'
);
select fk_ok(
  'public', 'rank_sources', 'user_id', 'public', 'profiles', 'id',
  'rank_sources ikut terhapus dengan profil'
);
select fk_ok(
  'public', 'rank_event_log', 'user_id', 'public', 'profiles', 'id',
  'rank_event_log ikut terhapus dengan profil'
);
select fk_ok(
  'public', 'rank_summary', 'user_id', 'public', 'profiles', 'id',
  'rank_summary ikut terhapus dengan profil'
);

select is(
  (select relrowsecurity from pg_class where oid = 'public.rank_thresholds'::regclass),
  true,
  'RLS rank_thresholds aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.lift_records'::regclass),
  true,
  'RLS lift_records aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.rank_sources'::regclass),
  true,
  'RLS rank_sources aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.rank_event_log'::regclass),
  true,
  'RLS rank_event_log aktif'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.rank_summary'::regclass),
  true,
  'RLS rank_summary aktif'
);

-- ---------------------------------------------------------------------------
-- Ambang dari PRD saja, tanpa nilai tambahan.
-- ---------------------------------------------------------------------------

select is(
  (select count(*)::integer from public.rank_thresholds),
  36,
  '36 ambang: 2 gender x 3 lift x 6 tier'
);
select is(
  (select count(*)::integer from public.rank_thresholds where gender = 'male'),
  18,
  '18 ambang pria'
);
select is(
  (select count(*)::integer from public.rank_thresholds where gender = 'female'),
  18,
  '18 ambang wanita'
);

select is(
  (select min_ratio from public.rank_thresholds
    where gender = 'male' and lift = 'squat' and tier = 'Gold'),
  1.500::numeric,
  'Gold pria squat 1,50'
);
select is(
  (select min_ratio from public.rank_thresholds
    where gender = 'male' and lift = 'bench' and tier = 'Bronze'),
  0.500::numeric,
  'Bronze pria bench 0,50'
);
select is(
  (select min_ratio from public.rank_thresholds
    where gender = 'female' and lift = 'deadlift' and tier = 'Elite'),
  2.560::numeric,
  'Elite wanita deadlift 2,56'
);

-- ---------------------------------------------------------------------------
-- Epley: 1 rep = beban, 2-10 rep memakai rumus, di luar itu tidak dihitung.
-- ---------------------------------------------------------------------------

select has_function(
  'public', 'rank_e1rm', array['numeric', 'integer'],
  'rank_e1rm ada'
);
select is(public.rank_e1rm(60, 1), 60.00::numeric, '1 repetisi memakai beban');
select is(public.rank_e1rm(60, 5), 70.00::numeric, '5 repetisi Epley 70 kg');
select is(public.rank_e1rm(60, 10), 80.00::numeric, '10 repetisi Epley 80 kg');
select is(public.rank_e1rm(60, 11), null::numeric, '11 repetisi tidak dihitung');
select is(public.rank_e1rm(null, 5), null::numeric, 'berat null tidak dihitung');

-- ---------------------------------------------------------------------------
-- Processor event: fungsi tersedia.
-- ---------------------------------------------------------------------------

select has_function(
  'public', 'rank_event_is_newer',
  array['timestamptz', 'timestamptz', 'uuid', 'text', 'timestamptz', 'timestamptz', 'uuid', 'text'],
  'rank_event_is_newer ada'
);
select has_function(
  'public', 'rank_process_user', array['uuid', 'integer'],
  'rank_process_user ada'
);
select has_function(
  'public', 'process_my_rank_events', array['integer'],
  'process_my_rank_events ada'
);
select has_function(
  'public', 'process_rank_events', array['integer'],
  'process_rank_events ada'
);

-- ---------------------------------------------------------------------------
-- Urutan event: recorded_at, delete menang saat seri, created_at, lalu id.
-- ---------------------------------------------------------------------------

select ok(
  public.rank_event_is_newer(
    '2026-11-02 10:00+00', '2026-11-02 10:01+00',
    '00000000-0000-4000-8000-0000000e0002', 'workout.saved',
    '2026-11-01 10:00+00', '2026-11-01 10:01+00',
    '00000000-0000-4000-8000-0000000e0001', 'workout.saved'
  ),
  'recorded_at lebih baru menang'
);
select ok(
  not public.rank_event_is_newer(
    '2026-11-01 10:00+00', '2026-11-03 10:02+00',
    '00000000-0000-4000-8000-0000000e0004', 'workout.saved',
    '2026-11-03 10:00+00', '2026-11-03 10:01+00',
    '00000000-0000-4000-8000-0000000e0003', 'workout.deleted'
  ),
  'recorded_at lebih lama kalah walau created_at lebih baru'
);
select ok(
  not public.rank_event_is_newer(
    '2026-11-04 10:00+00', '2026-11-04 10:10+00',
    '00000000-0000-4000-8000-0000000e0005', 'workout.saved',
    '2026-11-04 10:00+00', '2026-11-04 10:00+00',
    '00000000-0000-4000-8000-0000000e0006', 'workout.deleted'
  ),
  'delete menang saat recorded_at seri'
);
select ok(
  public.rank_event_is_newer(
    '2026-11-04 10:00+00', '2026-11-04 10:02+00',
    '00000000-0000-4000-8000-0000000e0005', 'workout.saved',
    '2026-11-04 10:00+00', '2026-11-04 10:01+00',
    '00000000-0000-4000-8000-0000000e0004', 'workout.saved'
  ),
  'created_at menentukan saat tipe dan recorded_at seri'
);

-- ---------------------------------------------------------------------------
-- Data bersih: buang event workout seed agar hasil deterministik.
-- ---------------------------------------------------------------------------

delete from public.activity_events
where user_id in (
  '00000000-0000-4000-8000-00000000000a',
  '00000000-0000-4000-8000-00000000000b'
)
  and type in ('workout.saved', 'workout.deleted');

delete from public.rank_sources
where user_id in (
  '00000000-0000-4000-8000-00000000000a',
  '00000000-0000-4000-8000-00000000000b'
);

-- ---------------------------------------------------------------------------
-- Satu event tersimpan: tiga lift, ratio 3 desimal, penanda konsumsi.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  id, user_id, type, source_id, local_date, recorded_at, created_at, payload
)
values (
  '00000000-0000-4000-8000-0000000e0001',
  '00000000-0000-4000-8000-00000000000a',
  'workout.saved', 'test-src-1', date '2026-11-01',
  '2026-11-01 10:00+00', '2026-11-01 10:01+00',
  jsonb_build_object(
    'bodyweight_kg', 70,
    'sets_completed', 3,
    'lifts', jsonb_build_array(
      jsonb_build_object('lift', 'squat', 'weight_kg', 60, 'reps', 5),
      jsonb_build_object('lift', 'bench', 'weight_kg', 50, 'reps', 5),
      jsonb_build_object('lift', 'deadlift', 'weight_kg', 100, 'reps', 5)
    )
  )
);

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  1,
  'satu event workout diproses'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  3,
  'tiga lift tercatat'
);
select is(
  (select weight_kg from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1' and lift = 'squat'),
  60.00::numeric,
  'squat tersimpan'
);
select is(
  (select ratio from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1' and lift = 'squat'),
  1.000::numeric,
  'ratio dibulatkan 3 desimal'
);
select is(
  (select deleted from public.rank_sources
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  false,
  'source tersimpan aktif'
);
select is(
  (select status from public.rank_event_log
    where event_id = '00000000-0000-4000-8000-0000000e0001'),
  'processed',
  'event ditandai processed'
);

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  0,
  'proses ulang tidak mengambil event yang sudah selesai'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  3,
  'proses ulang tidak menduplikasi record'
);

-- ---------------------------------------------------------------------------
-- Simpan ulang sesi: event lebih baru mengganti record sumber yang sama.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  id, user_id, type, source_id, local_date, recorded_at, created_at, payload
)
values (
  '00000000-0000-4000-8000-0000000e0002',
  '00000000-0000-4000-8000-00000000000a',
  'workout.saved', 'test-src-1', date '2026-11-02',
  '2026-11-02 10:00+00', '2026-11-02 10:01+00',
  jsonb_build_object(
    'bodyweight_kg', 70,
    'sets_completed', 3,
    'lifts', jsonb_build_array(
      jsonb_build_object('lift', 'squat', 'weight_kg', 80, 'reps', 5),
      jsonb_build_object('lift', 'bench', 'weight_kg', 50, 'reps', 5),
      jsonb_build_object('lift', 'deadlift', 'weight_kg', 100, 'reps', 5)
    )
  )
);

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  1,
  'event simpan ulang diproses'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  3,
  'simpan ulang tidak menambah baris lift'
);
select is(
  (select weight_kg from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1' and lift = 'squat'),
  80.00::numeric,
  'simpan ulang memakai beban terbaru'
);
select is(
  (select last_event_id from public.rank_sources
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  '00000000-0000-4000-8000-0000000e0002'::uuid,
  'source menunjuk event terbaru'
);

-- ---------------------------------------------------------------------------
-- Hapus sesi: tombstone tetap ada walau record dibuang.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  id, user_id, type, source_id, local_date, recorded_at, created_at, payload
)
values (
  '00000000-0000-4000-8000-0000000e0003',
  '00000000-0000-4000-8000-00000000000a',
  'workout.deleted', 'test-src-1', date '2026-11-03',
  '2026-11-03 10:00+00', '2026-11-03 10:01+00', '{}'::jsonb
);

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  1,
  'event hapus diproses'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  0,
  'hapus membuang record lift'
);
select is(
  (select deleted from public.rank_sources
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  true,
  'source ditandai terhapus'
);
select is(
  (select last_type from public.rank_sources
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  'workout.deleted',
  'source menyimpan tipe hapus'
);

-- ---------------------------------------------------------------------------
-- Replay event lama setelah hapus tidak boleh menghidupkan record.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  id, user_id, type, source_id, local_date, recorded_at, created_at, payload
)
values (
  '00000000-0000-4000-8000-0000000e0004',
  '00000000-0000-4000-8000-00000000000a',
  'workout.saved', 'test-src-1', date '2026-11-01',
  '2026-11-01 10:00+00', '2026-11-03 10:02+00',
  jsonb_build_object(
    'bodyweight_kg', 70,
    'sets_completed', 1,
    'lifts', jsonb_build_array(
      jsonb_build_object('lift', 'squat', 'weight_kg', 60, 'reps', 5)
    )
  )
);

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  1,
  'replay lama tetap dikonsumsi'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  0,
  'replay lama tidak menghidupkan record'
);
select is(
  (select last_event_id from public.rank_sources
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-1'),
  '00000000-0000-4000-8000-0000000e0003'::uuid,
  'replay lama tidak menggeser tombstone'
);

-- ---------------------------------------------------------------------------
-- Delete menang saat recorded_at seri, walau created_at lebih lama.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  id, user_id, type, source_id, local_date, recorded_at, created_at, payload
)
values
  (
    '00000000-0000-4000-8000-0000000e0005',
    '00000000-0000-4000-8000-00000000000a',
    'workout.saved', 'test-src-2', date '2026-11-04',
    '2026-11-04 10:00+00', '2026-11-04 10:00+00',
    jsonb_build_object(
      'bodyweight_kg', 70,
      'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'squat', 'weight_kg', 70, 'reps', 5)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000e0006',
    '00000000-0000-4000-8000-00000000000a',
    'workout.deleted', 'test-src-2', date '2026-11-04',
    '2026-11-04 10:00+00', '2026-11-04 10:05+00', '{}'::jsonb
  );

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  2,
  'dua event seri diproses'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-2'),
  0,
  'delete seri membuang record'
);
select is(
  (select deleted from public.rank_sources
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-2'),
  true,
  'delete seri menang'
);
select is(
  (select last_event_id from public.rank_sources
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-2'),
  '00000000-0000-4000-8000-0000000e0006'::uuid,
  'delete seri menjadi event efektif'
);

-- ---------------------------------------------------------------------------
-- Payload rusak tidak menggagalkan batch; event lain tetap jalan dan bisa
-- dicoba ulang setelah diperbaiki.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  id, user_id, type, source_id, local_date, recorded_at, created_at, payload
)
values
  (
    '00000000-0000-4000-8000-0000000e0007',
    '00000000-0000-4000-8000-00000000000a',
    'workout.saved', 'test-src-3', date '2026-11-05',
    '2026-11-05 10:00+00', '2026-11-05 10:01+00',
    jsonb_build_object('bodyweight_kg', 70, 'lifts', 'rusak')
  ),
  (
    '00000000-0000-4000-8000-0000000e0008',
    '00000000-0000-4000-8000-00000000000a',
    'workout.saved', 'test-src-4', date '2026-11-05',
    '2026-11-05 10:00+00', '2026-11-05 10:02+00',
    jsonb_build_object(
      'bodyweight_kg', 70,
      'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'bench', 'weight_kg', 50, 'reps', 5)
      )
    )
  );

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  2,
  'batch tetap memproses kedua event'
);
select is(
  (select status from public.rank_event_log
    where event_id = '00000000-0000-4000-8000-0000000e0007'),
  'failed',
  'payload rusak dicatat gagal'
);
select is(
  (select status from public.rank_event_log
    where event_id = '00000000-0000-4000-8000-0000000e0008'),
  'processed',
  'event sehat tetap selesai'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-4'),
  1,
  'event sehat tetap menulis record'
);

update public.activity_events
set payload = jsonb_build_object(
  'bodyweight_kg', 70,
  'sets_completed', 1,
  'lifts', jsonb_build_array(
    jsonb_build_object('lift', 'squat', 'weight_kg', 60, 'reps', 5)
  )
)
where id = '00000000-0000-4000-8000-0000000e0007';

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  1,
  'event gagal dicoba ulang'
);
select is(
  (select status from public.rank_event_log
    where event_id = '00000000-0000-4000-8000-0000000e0007'),
  'processed',
  'event gagal menjadi selesai setelah diperbaiki'
);
select is(
  (select attempts from public.rank_event_log
    where event_id = '00000000-0000-4000-8000-0000000e0007'),
  2,
  'percobaan kedua tercatat'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-3'),
  1,
  'event yang diperbaiki menulis record'
);

-- ---------------------------------------------------------------------------
-- Bodyweight null, reps di luar 1-10, dan event non-workout.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  id, user_id, type, source_id, local_date, recorded_at, created_at, payload
)
values
  (
    '00000000-0000-4000-8000-0000000e0009',
    '00000000-0000-4000-8000-00000000000a',
    'workout.saved', 'test-src-5', date '2026-11-05',
    '2026-11-05 11:00+00', '2026-11-05 11:01+00',
    jsonb_build_object(
      'bodyweight_kg', null,
      'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'squat', 'weight_kg', 60, 'reps', 5)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000e0010',
    '00000000-0000-4000-8000-00000000000a',
    'workout.saved', 'test-src-6', date '2026-11-05',
    '2026-11-05 11:00+00', '2026-11-05 11:02+00',
    jsonb_build_object(
      'bodyweight_kg', 70,
      'sets_completed', 2,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'squat', 'weight_kg', 60, 'reps', 11),
        jsonb_build_object('lift', 'bench', 'weight_kg', 60, 'reps', 10)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000e0011',
    '00000000-0000-4000-8000-00000000000a',
    'cardio.saved', 'test-src-7', date '2026-11-05',
    '2026-11-05 11:00+00', '2026-11-05 11:03+00',
    jsonb_build_object('minutes', 25)
  );

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  2,
  'hanya dua event workout yang dikonsumsi'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-5'),
  0,
  'bodyweight null tidak menulis record'
);
select is(
  (select status from public.rank_event_log
    where event_id = '00000000-0000-4000-8000-0000000e0009'),
  'processed',
  'bodyweight null tetap selesai diproses'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-6'),
  1,
  'reps 11 diabaikan, reps 10 dihitung'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-6' and lift = 'squat'),
  0,
  'reps di luar 1-10 tidak menjadi record'
);
select is(
  (select count(*)::integer from public.rank_event_log
    where event_id = '00000000-0000-4000-8000-0000000e0011'),
  0,
  'event non-workout tidak dikonsumsi rank'
);
select is(
  (select processed_at from public.activity_events
    where id = '00000000-0000-4000-8000-0000000e0011'),
  null::timestamptz,
  'processed_at global event non-workout tidak disentuh'
);

-- ---------------------------------------------------------------------------
-- Hapus lalu simpan baru yang lebih baru menghidupkan source kembali.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  id, user_id, type, source_id, local_date, recorded_at, created_at, payload
)
values
  (
    '00000000-0000-4000-8000-0000000e0012',
    '00000000-0000-4000-8000-00000000000a',
    'workout.deleted', 'test-src-8', date '2026-11-06',
    '2026-11-06 10:00+00', '2026-11-06 10:01+00', '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-0000000e0013',
    '00000000-0000-4000-8000-00000000000a',
    'workout.saved', 'test-src-8', date '2026-11-07',
    '2026-11-07 10:00+00', '2026-11-07 10:01+00',
    jsonb_build_object(
      'bodyweight_kg', 70,
      'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'deadlift', 'weight_kg', 100, 'reps', 5)
      )
    )
  );

select is(
  public.rank_process_user('00000000-0000-4000-8000-00000000000a', 100),
  2,
  'hapus lalu simpan baru diproses berurutan'
);
select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-8'),
  1,
  'simpan baru menghidupkan record'
);
select is(
  (select deleted from public.rank_sources
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-8'),
  false,
  'source kembali aktif'
);
select is(
  (select last_event_id from public.rank_sources
    where user_id = '00000000-0000-4000-8000-00000000000a'
      and source_id = 'test-src-8'),
  '00000000-0000-4000-8000-0000000e0013'::uuid,
  'source menunjuk simpan terbaru'
);

-- ---------------------------------------------------------------------------
-- Pemanggil hanya memproses event miliknya sendiri.
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-00000000000a')::text,
  true
);

select is(
  public.process_my_rank_events(100),
  0,
  'process_my_rank_events memakai auth.uid dan tidak ada event baru'
);

-- ---------------------------------------------------------------------------
-- Read path: fungsi tersedia.
-- ---------------------------------------------------------------------------

select has_function(
  'public', 'recompute_rank_for_user', array['uuid'],
  'recompute_rank_for_user ada'
);
select has_function('public', 'get_my_rank', 'get_my_rank ada');
select has_function(
  'public', 'confirm_rank_record', array['uuid'],
  'confirm_rank_record ada'
);
select has_function(
  'public', 'rank_tier_for_ratio', array['text', 'text', 'numeric'],
  'rank_tier_for_ratio ada'
);

-- ---------------------------------------------------------------------------
-- Pengguna uji terpisah agar window, gender, dan konfirmasi tidak saling
-- mengganggu data processor di atas.
-- ---------------------------------------------------------------------------

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-0000000c0001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'rank-male@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')), now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'rank_male', 'locale', 'en', 'timezone', 'UTC')
  ),
  (
    '00000000-0000-4000-8000-0000000c0002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'rank-female@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')), now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'rank_female', 'locale', 'en', 'timezone', 'UTC')
  ),
  (
    '00000000-0000-4000-8000-0000000c0003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'rank-other@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')), now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'rank_other', 'locale', 'en', 'timezone', 'UTC')
  ),
  (
    '00000000-0000-4000-8000-0000000c0004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'rank-null@gymapp.local',
    extensions.crypt('GymApp123!', extensions.gen_salt('bf')), now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('username', 'rank_null', 'locale', 'en', 'timezone', 'UTC')
  );

update public.profiles set gender = 'male'
where id = '00000000-0000-4000-8000-0000000c0001';
update public.profiles set gender = 'female'
where id = '00000000-0000-4000-8000-0000000c0002';
update public.profiles set gender = 'other'
where id = '00000000-0000-4000-8000-0000000c0003';
update public.profiles set gender = null
where id = '00000000-0000-4000-8000-0000000c0004';

create temp table rank_test_snapshot (
  id integer primary key,
  data jsonb
);
insert into rank_test_snapshot values (1, null);

-- ---------------------------------------------------------------------------
-- Pria: Gold dari PRD, tier tepat, gap kg, window 180 hari, dan lonjakan
-- di atas 20% yang menunggu konfirmasi.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  user_id, type, source_id, local_date, recorded_at, payload
)
values
  (
    '00000000-0000-4000-8000-0000000c0001',
    'workout.saved', 'rank-male-squat-old', (now() - interval '200 days')::date,
    now() - interval '200 days',
    jsonb_build_object(
      'bodyweight_kg', 70, 'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'squat', 'weight_kg', 100, 'reps', 5)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000c0001',
    'workout.saved', 'rank-male-squat-new', (now() - interval '10 days')::date,
    now() - interval '10 days',
    jsonb_build_object(
      'bodyweight_kg', 70, 'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'squat', 'weight_kg', 105, 'reps', 5)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000c0001',
    'workout.saved', 'rank-male-squat-huge', (now() - interval '5 days')::date,
    now() - interval '5 days',
    jsonb_build_object(
      'bodyweight_kg', 70, 'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'squat', 'weight_kg', 130, 'reps', 5)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000c0001',
    'workout.saved', 'rank-male-bench', (now() - interval '10 days')::date,
    now() - interval '10 days',
    jsonb_build_object(
      'bodyweight_kg', 70, 'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'bench', 'weight_kg', 60, 'reps', 5)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000c0001',
    'workout.saved', 'rank-male-dead-old', (now() - interval '200 days')::date,
    now() - interval '200 days',
    jsonb_build_object(
      'bodyweight_kg', 70, 'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'deadlift', 'weight_kg', 140, 'reps', 5)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000c0001',
    'workout.saved', 'rank-male-dead-new', (now() - interval '10 days')::date,
    now() - interval '10 days',
    jsonb_build_object(
      'bodyweight_kg', 70, 'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'deadlift', 'weight_kg', 100, 'reps', 5)
      )
    )
  );

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-0000000c0001')::text,
  true
);
update rank_test_snapshot set data = public.get_my_rank() where id = 1;

select is(
  (select data ->> 'policy' from rank_test_snapshot where id = 1),
  'standard',
  'pria memakai ambang standar'
);
select is(
  (select data -> 'lifts' -> 0 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Gold',
  'squat pria 1,750 masuk Gold'
);
select is(
  (select (data -> 'lifts' -> 0 -> 'active' ->> 'e1rm_kg')::numeric
    from rank_test_snapshot where id = 1),
  122.50::numeric,
  'rank aktif memakai rekor 10 hari terakhir'
);
select is(
  (select (data -> 'lifts' -> 0 -> 'all_time' ->> 'e1rm_kg')::numeric
    from rank_test_snapshot where id = 1),
  122.50::numeric,
  'rekor sepanjang waktu terpisah dan masih 122,5'
);
select is(
  (select (data -> 'lifts' -> 0 -> 'pending' ->> 'e1rm_kg')::numeric
    from rank_test_snapshot where id = 1),
  151.67::numeric,
  'lonjakan di atas 20 persen ditahan sebagai pending'
);
select is(
  (select data -> 'lifts' -> 1 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Gold',
  'bench pria 1,000 Gold'
);
select is(
  (select (data -> 'lifts' -> 1 -> 'active' ->> 'ratio')::numeric
    from rank_test_snapshot where id = 1),
  1.000::numeric,
  'ratio bench pria 1,000'
);
select is(
  (select data -> 'lifts' -> 1 -> 'next_tier' ->> 'tier' from rank_test_snapshot where id = 1),
  'Platinum',
  'tier berikut bench pria Platinum'
);
select is(
  (select (data -> 'lifts' -> 1 -> 'next_tier' ->> 'gap_kg')::numeric
    from rank_test_snapshot where id = 1),
  14.00::numeric,
  'gap bench pria 14 kg'
);
select is(
  (select data -> 'lifts' -> 2 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Silver',
  'deadlift aktif 10 hari terakhir Silver'
);
select is(
  (select (data -> 'lifts' -> 2 -> 'active' ->> 'e1rm_kg')::numeric
    from rank_test_snapshot where id = 1),
  116.67::numeric,
  'deadlift aktif memakai 116,67 kg'
);
select is(
  (select data -> 'lifts' -> 2 -> 'all_time' ->> 'tier' from rank_test_snapshot where id = 1),
  'Gold',
  'deadlift sepanjang waktu Gold dari 200 hari lalu'
);
select is(
  (select (data -> 'lifts' -> 2 -> 'all_time' ->> 'e1rm_kg')::numeric
    from rank_test_snapshot where id = 1),
  163.33::numeric,
  'deadlift sepanjang waktu memakai 163,33 kg'
);
select is(
  (select data -> 'lifts' -> 2 -> 'next_tier' ->> 'tier' from rank_test_snapshot where id = 1),
  'Gold',
  'tier berikut deadlift aktif Gold'
);
select is(
  (select (data -> 'lifts' -> 2 -> 'next_tier' ->> 'gap_kg')::numeric
    from rank_test_snapshot where id = 1),
  23.33::numeric,
  'gap deadlift aktif 23,33 kg'
);

-- ---------------------------------------------------------------------------
-- Konfirmasi lonjakan: akun lain ditolak, pemilik bisa mengonfirmasi.
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-0000000c0002')::text,
  true
);

select throws_ok(
  format(
    'select public.confirm_rank_record(%L)',
    (select data -> 'lifts' -> 0 -> 'pending' ->> 'record_id'
      from rank_test_snapshot where id = 1)
  ),
  'P0001',
  'record_not_found',
  'akun lain tidak bisa mengonfirmasi record'
);
select is(
  (select confirmed_at from public.lift_records where id = (
    select (data -> 'lifts' -> 0 -> 'pending' ->> 'record_id')::uuid
    from rank_test_snapshot where id = 1
  )),
  null::timestamptz,
  'record tetap belum dikonfirmasi setelah percobaan akun lain'
);

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-0000000c0001')::text,
  true
);
select public.confirm_rank_record((
  select (data -> 'lifts' -> 0 -> 'pending' ->> 'record_id')::uuid
  from rank_test_snapshot where id = 1
));
update rank_test_snapshot set data = public.get_my_rank() where id = 1;

select is(
  (select (data -> 'lifts' -> 0 -> 'active' ->> 'e1rm_kg')::numeric
    from rank_test_snapshot where id = 1),
  151.67::numeric,
  'record terkonfirmasi menjadi rank aktif'
);
select is(
  (select data -> 'lifts' -> 0 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Diamond',
  'lonjakan terkonfirmasi masuk Diamond'
);
select is(
  (select data -> 'lifts' -> 0 -> 'pending' from rank_test_snapshot where id = 1),
  'null'::jsonb,
  'pending kosong setelah konfirmasi'
);

-- ---------------------------------------------------------------------------
-- Wanita: ambang berbeda, ratio 3 desimal, dan rep 1.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  user_id, type, source_id, local_date, recorded_at, payload
)
values
  (
    '00000000-0000-4000-8000-0000000c0002',
    'workout.saved', 'rank-female-squat', (now() - interval '10 days')::date,
    now() - interval '10 days',
    jsonb_build_object(
      'bodyweight_kg', 60, 'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'squat', 'weight_kg', 72, 'reps', 6)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000c0002',
    'workout.saved', 'rank-female-dead', (now() - interval '10 days')::date,
    now() - interval '10 days',
    jsonb_build_object(
      'bodyweight_kg', 60, 'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'deadlift', 'weight_kg', 95, 'reps', 5)
      )
    )
  ),
  (
    '00000000-0000-4000-8000-0000000c0002',
    'workout.saved', 'rank-female-bench', (now() - interval '10 days')::date,
    now() - interval '10 days',
    jsonb_build_object(
      'bodyweight_kg', 60, 'sets_completed', 1,
      'lifts', jsonb_build_array(
        jsonb_build_object('lift', 'bench', 'weight_kg', 42, 'reps', 1)
      )
    )
  );

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-0000000c0002')::text,
  true
);
update rank_test_snapshot set data = public.get_my_rank() where id = 1;

select is(
  (select data ->> 'policy' from rank_test_snapshot where id = 1),
  'standard',
  'wanita memakai ambang standar'
);
select is(
  (select data -> 'lifts' -> 0 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Platinum',
  'squat wanita 1,440 tepat di Platinum'
);
select is(
  (select data -> 'lifts' -> 0 -> 'next_tier' ->> 'tier' from rank_test_snapshot where id = 1),
  'Diamond',
  'tier berikut squat wanita Diamond'
);
select is(
  (select (data -> 'lifts' -> 0 -> 'next_tier' ->> 'gap_kg')::numeric
    from rank_test_snapshot where id = 1),
  14.40::numeric,
  'gap squat wanita 14,4 kg'
);
select is(
  (select (data -> 'lifts' -> 2 -> 'active' ->> 'ratio')::numeric
    from rank_test_snapshot where id = 1),
  1.847::numeric,
  'ratio wanita dibulatkan 3 desimal'
);
select is(
  (select data -> 'lifts' -> 2 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Gold',
  'deadlift wanita 1,847 Gold'
);
select is(
  (select (data -> 'lifts' -> 2 -> 'next_tier' ->> 'gap_kg')::numeric
    from rank_test_snapshot where id = 1),
  4.37::numeric,
  'gap deadlift wanita 4,37 kg'
);
select is(
  (select data -> 'lifts' -> 1 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Gold',
  'bench wanita rep 1 tepat di Gold'
);
select is(
  (select (data -> 'lifts' -> 1 -> 'active' ->> 'e1rm_kg')::numeric
    from rank_test_snapshot where id = 1),
  42.00::numeric,
  'rep 1 memakai beban sebagai e1RM'
);

-- ---------------------------------------------------------------------------
-- Gender other dan null tidak pernah memakai ambang pria/wanita.
-- ---------------------------------------------------------------------------

insert into public.activity_events (
  user_id, type, source_id, local_date, recorded_at, payload
)
values (
  '00000000-0000-4000-8000-0000000c0003',
  'workout.saved', 'rank-other-squat', (now() - interval '10 days')::date,
  now() - interval '10 days',
  jsonb_build_object(
    'bodyweight_kg', 80, 'sets_completed', 1,
    'lifts', jsonb_build_array(
      jsonb_build_object('lift', 'squat', 'weight_kg', 100, 'reps', 5)
    )
  )
);

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-0000000c0003')::text,
  true
);
update rank_test_snapshot set data = public.get_my_rank() where id = 1;

select is(
  (select data ->> 'policy' from rank_test_snapshot where id = 1),
  'unsupported_gender',
  'gender other memakai kebijakan Unranked'
);
select is(
  (select data ->> 'gender' from rank_test_snapshot where id = 1),
  'other',
  'snapshot menampilkan gender other'
);
select is(
  (select data -> 'lifts' -> 0 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Unranked',
  'gender other tidak memakai ambang pria'
);
select is(
  (select (data -> 'lifts' -> 0 -> 'active' ->> 'ratio')::numeric
    from rank_test_snapshot where id = 1),
  1.458::numeric,
  'rasio tetap ditampilkan untuk gender other'
);
select is(
  (select data -> 'lifts' -> 0 -> 'next_tier' from rank_test_snapshot where id = 1),
  'null'::jsonb,
  'tier berikut kosong untuk gender other'
);

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-0000000c0004')::text,
  true
);
update rank_test_snapshot set data = public.get_my_rank() where id = 1;

select is(
  (select data ->> 'policy' from rank_test_snapshot where id = 1),
  'missing_gender',
  'gender null memakai kebijakan data gender belum diisi'
);
select is(
  (select data -> 'lifts' -> 0 -> 'active' from rank_test_snapshot where id = 1),
  'null'::jsonb,
  'tanpa data rank aktif kosong'
);

insert into public.activity_events (
  user_id, type, source_id, local_date, recorded_at, payload
)
values (
  '00000000-0000-4000-8000-0000000c0004',
  'workout.saved', 'rank-null-squat', (now() - interval '10 days')::date,
  now() - interval '10 days',
  jsonb_build_object(
    'bodyweight_kg', 80, 'sets_completed', 1,
    'lifts', jsonb_build_array(
      jsonb_build_object('lift', 'squat', 'weight_kg', 100, 'reps', 5)
    )
  )
);

update rank_test_snapshot set data = public.get_my_rank() where id = 1;

select is(
  (select data -> 'lifts' -> 0 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Unranked',
  'gender null tidak memakai ambang pria walau ada data'
);
select is(
  (select (data -> 'lifts' -> 0 -> 'active' ->> 'ratio')::numeric
    from rank_test_snapshot where id = 1),
  1.458::numeric,
  'rasio tetap ditampilkan untuk gender null'
);

-- ---------------------------------------------------------------------------
-- Integrasi RPC Dev A: save_workout_session -> processor -> get_my_rank.
-- Payload rank rusak tidak boleh menggagalkan penyimpanan latihan.
-- ---------------------------------------------------------------------------

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data
)
values (
  '00000000-0000-4000-8000-0000000c0005',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'rank-integration@gymapp.local',
  extensions.crypt('GymApp123!', extensions.gen_salt('bf')), now(),
  jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
  jsonb_build_object('username', 'rank_integration', 'locale', 'id', 'timezone', 'UTC')
);

update public.profiles set gender = 'male'
where id = '00000000-0000-4000-8000-0000000c0005';

insert into public.body_weights (user_id, weight_kg, measured_at, local_date, recorded_at, source)
values (
  '00000000-0000-4000-8000-0000000c0005',
  70, now(), current_date, now(), 'manual'
);

insert into public.activity_events (
  user_id, type, source_id, local_date, recorded_at, payload
)
values (
  '00000000-0000-4000-8000-0000000c0005',
  'workout.saved', 'rank-integration-bad', current_date, now(),
  jsonb_build_object('bodyweight_kg', 70, 'lifts', 'rusak')
);

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-0000000c0005')::text,
  true
);

create temp table rank_test_session (session_id uuid);
insert into rank_test_session (session_id)
select public.save_workout_session(
  null,
  'Rank integration',
  null,
  current_date,
  now(),
  now(),
  jsonb_build_array(
    jsonb_build_object(
      'exercise_id', (select id from public.exercises where slug = 'bench_press'),
      'weight_kg', 60,
      'reps', 5
    )
  )
);

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-0000000c0005')::text,
  true
);

select isnt(
  (select session_id from rank_test_session),
  null::uuid,
  'save_workout_session tetap berhasil walau ada payload rank rusak'
);
select is(
  (select count(*)::integer from public.activity_events
    where user_id = '00000000-0000-4000-8000-0000000c0005'
      and type = 'workout.saved'
      and source_id = (select session_id::text from rank_test_session)),
  1,
  'RPC Dev A menulis event workout.saved'
);

update rank_test_snapshot set data = public.get_my_rank() where id = 1;

select is(
  (select data ->> 'policy' from rank_test_snapshot where id = 1),
  'standard',
  'snapshot tetap terbaca setelah processor gagal di event lain'
);
select is(
  (select data -> 'lifts' -> 1 -> 'active' ->> 'tier' from rank_test_snapshot where id = 1),
  'Gold',
  'bench 60 kg x 5 pria 70 kg menjadi Gold lewat RPC'
);
select is(
  (select (data -> 'lifts' -> 1 -> 'active' ->> 'ratio')::numeric
    from rank_test_snapshot where id = 1),
  1.000::numeric,
  'ratio hasil RPC 1,000'
);
select is(
  (select l.status
    from public.rank_event_log l
    join public.activity_events e on e.id = l.event_id
    where e.user_id = '00000000-0000-4000-8000-0000000c0005'
      and e.source_id = 'rank-integration-bad'),
  'failed',
  'payload rank rusak dicatat gagal tanpa menggagalkan save'
);
select is(
  (select l.status
    from public.rank_event_log l
    join public.activity_events e on e.id = l.event_id
    where e.user_id = '00000000-0000-4000-8000-0000000c0005'
      and e.source_id = (select session_id::text from rank_test_session)),
  'processed',
  'event hasil save_workout_session diproses rank'
);
select ok(
  (select alltime_record_id is not null
    from public.rank_summary
    where user_id = '00000000-0000-4000-8000-0000000c0005'
      and lift = 'bench'),
  'ringkasan rank terisi untuk pengguna integrasi'
);

-- ---------------------------------------------------------------------------
-- Isolasi: akun lain tidak bisa membaca atau menulis data rank.
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', '00000000-0000-4000-8000-0000000c0002')::text,
  true
);

select is(
  (select count(*)::integer from public.lift_records
    where user_id = '00000000-0000-4000-8000-0000000c0005'),
  0,
  'RLS menyembunyikan lift_records akun lain'
);
select is(
  (select count(*)::integer from public.rank_summary
    where user_id = '00000000-0000-4000-8000-0000000c0005'),
  0,
  'RLS menyembunyikan rank_summary akun lain'
);
select throws_ok(
  $sql$insert into public.rank_summary (user_id, lift)
    values ('00000000-0000-4000-8000-0000000c0005', 'squat')$sql$,
  '42501',
  null::text,
  'klien tidak bisa insert rank_summary langsung'
);
select throws_ok(
  $sql$update public.rank_summary set updated_at = now()$sql$,
  '42501',
  null::text,
  'klien tidak bisa update rank_summary langsung'
);
select throws_ok(
  $sql$delete from public.lift_records$sql$,
  '42501',
  null::text,
  'klien tidak bisa delete lift_records langsung'
);

reset role;

insert into public.activity_events (user_id, type, source_id, local_date, recorded_at, payload)
values ('00000000-0000-4000-8000-0000000c0001', 'workout.saved', 'rank-male-bench-lower-e1rm',
  current_date, now(), '{"bodyweight_kg":60,"sets_completed":1,"lifts":[{"lift":"bench","weight_kg":66,"reps":1}]}'::jsonb);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000c0001"}', true);
select is(
  (select (lift #>> '{active,ratio}')::numeric
   from jsonb_array_elements(public.get_my_rank()->'lifts') as lift
   where lift->>'lift' = 'bench'),
  1.100::numeric,
  'rank aktif memilih rasio lebih tinggi walaupun e1RM lebih rendah'
);

insert into public.activity_events (user_id, type, source_id, local_date, recorded_at, payload)
values
  ('00000000-0000-4000-8000-0000000c0001', 'workout.saved', 'rank-precision',
    current_date, now(), '{"bodyweight_kg":62,"sets_completed":1,"lifts":[{"lift":"bench","weight_kg":48.92,"reps":8}]}'::jsonb),
  ('00000000-0000-4000-8000-0000000c0001', 'workout.saved', 'rank-expired-edit',
    current_date - 200, now(), '{"bodyweight_kg":50,"sets_completed":1,"lifts":[{"lift":"bench","weight_kg":65,"reps":1}]}'::jsonb);

select public.get_my_rank();
select is((select ratio from public.lift_records where source_id = 'rank-precision'),
  0.999::numeric, 'rasio dibulatkan setelah e1RM dibagi berat badan');
select is(
  (select (lift #>> '{active,ratio}')::numeric
   from jsonb_array_elements(public.get_my_rank()->'lifts') as lift
   where lift->>'lift' = 'bench'),
  1.100::numeric,
  'edit sesi lama tidak membuat sesi aktif kembali'
);

insert into public.activity_events (user_id, type, source_id, local_date, recorded_at, payload)
values
  ('00000000-0000-4000-8000-0000000c0001', 'workout.saved', 'rank-male-squat-huge',
    current_date - 5, now(), '{"bodyweight_kg":70,"sets_completed":1,"lifts":[{"lift":"squat","weight_kg":130,"reps":5}]}'::jsonb),
  ('00000000-0000-4000-8000-0000000c0001', 'workout.saved', 'rank-mixed-session',
    current_date, now(), '{"bodyweight_kg":70,"sets_completed":2,"lifts":[{"lift":"bench","weight_kg":110,"reps":1},{"lift":"bench","weight_kg":81,"reps":1}]}'::jsonb);

select public.get_my_rank();
select ok((select confirmed_at is not null from public.lift_records where source_id = 'rank-male-squat-huge'),
  'edit tanpa perubahan set mempertahankan konfirmasi');
select is(
  (select array[(lift #>> '{active,e1rm_kg}')::numeric, (lift #>> '{pending,e1rm_kg}')::numeric]
   from jsonb_array_elements(public.get_my_rank()->'lifts') as lift
   where lift->>'lift' = 'bench'),
  array[81,110]::numeric[],
  'set sah tetap dihitung ketika set lebih berat di sesi yang sama tertahan'
);

create temp table earlier_pending as
select id from public.lift_records where source_id = 'rank-mixed-session' and weight_kg = 110;

insert into public.activity_events (user_id, type, source_id, local_date, recorded_at, created_at, payload)
values ('00000000-0000-4000-8000-0000000c0001', 'workout.saved', 'rank-mixed-session',
  current_date, now() + interval '1 second', now() + interval '1 second',
  '{"bodyweight_kg":65,"sets_completed":2,"lifts":[{"lift":"bench","weight_kg":110,"reps":1},{"lift":"bench","weight_kg":81,"reps":1}]}'::jsonb);

select public.get_my_rank();
select throws_ok(
  'select public.confirm_rank_record((select id from earlier_pending))',
  'P0001', 'record_not_found', 'konfirmasi lama tidak berlaku setelah berat badan berubah'
);
select is(
  (select (lift #>> '{pending,e1rm_kg}')::numeric
   from jsonb_array_elements(public.get_my_rank()->'lifts') as lift
   where lift->>'lift' = 'bench'),
  110::numeric, 'kandidat hasil edit material masih menunggu konfirmasi'
);

select * from finish();
rollback;
