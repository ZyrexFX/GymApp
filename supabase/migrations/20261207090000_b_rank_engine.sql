-- Fase 2 - Dev B: mesin rank kekuatan.
-- Sumber angka: PRD "Latihan dan rank kekuatan" (ambang tier pria/wanita).
-- Semua hasil rank dihitung server; klien hanya membaca lewat RPC.

-- ---------------------------------------------------------------------------
-- Ambang tier. Hanya angka dari PRD, tanpa nilai tambahan.
-- ---------------------------------------------------------------------------

create table public.rank_thresholds (
  gender text not null check (gender in ('male', 'female')),
  lift text not null check (lift in ('squat', 'bench', 'deadlift')),
  tier text not null check (tier in (
    'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Elite'
  )),
  tier_order smallint not null check (tier_order between 1 and 6),
  min_ratio numeric(6, 3) not null check (min_ratio > 0),
  primary key (gender, lift, tier),
  unique (gender, lift, tier_order)
);

comment on table public.rank_thresholds is
  'Ambang rasio e1RM / berat badan dari PRD. Pria dan wanita dipisah; tidak ada fallback diam-diam.';

insert into public.rank_thresholds (gender, lift, tier, tier_order, min_ratio)
values
  ('male', 'squat', 'Bronze', 1, 0.750),
  ('male', 'squat', 'Silver', 2, 1.125),
  ('male', 'squat', 'Gold', 3, 1.500),
  ('male', 'squat', 'Platinum', 4, 1.800),
  ('male', 'squat', 'Diamond', 5, 2.100),
  ('male', 'squat', 'Elite', 6, 2.400),
  ('male', 'bench', 'Bronze', 1, 0.500),
  ('male', 'bench', 'Silver', 2, 0.750),
  ('male', 'bench', 'Gold', 3, 1.000),
  ('male', 'bench', 'Platinum', 4, 1.200),
  ('male', 'bench', 'Diamond', 5, 1.400),
  ('male', 'bench', 'Elite', 6, 1.600),
  ('male', 'deadlift', 'Bronze', 1, 1.000),
  ('male', 'deadlift', 'Silver', 2, 1.500),
  ('male', 'deadlift', 'Gold', 3, 2.000),
  ('male', 'deadlift', 'Platinum', 4, 2.400),
  ('male', 'deadlift', 'Diamond', 5, 2.800),
  ('male', 'deadlift', 'Elite', 6, 3.200),
  ('female', 'squat', 'Bronze', 1, 0.600),
  ('female', 'squat', 'Silver', 2, 0.900),
  ('female', 'squat', 'Gold', 3, 1.200),
  ('female', 'squat', 'Platinum', 4, 1.440),
  ('female', 'squat', 'Diamond', 5, 1.680),
  ('female', 'squat', 'Elite', 6, 1.920),
  ('female', 'bench', 'Bronze', 1, 0.350),
  ('female', 'bench', 'Silver', 2, 0.525),
  ('female', 'bench', 'Gold', 3, 0.700),
  ('female', 'bench', 'Platinum', 4, 0.840),
  ('female', 'bench', 'Diamond', 5, 0.980),
  ('female', 'bench', 'Elite', 6, 1.120),
  ('female', 'deadlift', 'Bronze', 1, 0.800),
  ('female', 'deadlift', 'Silver', 2, 1.200),
  ('female', 'deadlift', 'Gold', 3, 1.600),
  ('female', 'deadlift', 'Platinum', 4, 1.920),
  ('female', 'deadlift', 'Diamond', 5, 2.240),
  ('female', 'deadlift', 'Elite', 6, 2.560);

-- ---------------------------------------------------------------------------
-- Ledger kandidat record per sesi/lift. Satu baris = set terbaik dari satu
-- event workout.saved untuk satu lift. Baris diganti saat sesi disimpan ulang.
-- ---------------------------------------------------------------------------

create table public.lift_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  source_id text not null check (char_length(source_id) between 1 and 200),
  lift text not null check (lift in ('squat', 'bench', 'deadlift')),
  event_id uuid not null references public.activity_events (id) on delete cascade,
  weight_kg numeric(6, 2) not null
    check (weight_kg > 0 and weight_kg <= 1000),
  reps integer not null check (reps between 1 and 10),
  bodyweight_kg numeric(5, 2) not null
    check (bodyweight_kg > 0 and bodyweight_kg <= 500),
  e1rm_kg numeric(7, 2) not null check (e1rm_kg > 0),
  ratio numeric(7, 3) not null check (ratio >= 0),
  achieved_at timestamptz not null,
  event_created_at timestamptz not null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, source_id, lift, weight_kg, reps)
);

comment on table public.lift_records is
  'Kandidat record dari event workout.saved. confirmed_at hanya dipakai untuk lonjakan e1RM di atas 20%.';
comment on column public.lift_records.ratio is
  'e1RM dibagi berat badan saat set dicatat, dibulatkan 3 desimal.';

create index lift_records_user_lift_idx
  on public.lift_records (user_id, lift, achieved_at desc, e1rm_kg desc);

create index lift_records_event_idx
  on public.lift_records (event_id);

-- ---------------------------------------------------------------------------
-- Tombstone per source_id: event mana yang efektif untuk satu sesi, supaya
-- replay lama tidak menghidupkan hasil yang sudah dihapus.
-- ---------------------------------------------------------------------------

create table public.rank_sources (
  user_id uuid not null references public.profiles (id) on delete cascade,
  source_id text not null check (char_length(source_id) between 1 and 200),
  last_event_id uuid not null,
  last_type text not null check (last_type in ('workout.saved', 'workout.deleted')),
  last_recorded_at timestamptz not null,
  last_created_at timestamptz not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, source_id)
);

comment on table public.rank_sources is
  'Urutan deterministik per sesi: recorded_at, delete menang saat seri, created_at, lalu id event.';

-- ---------------------------------------------------------------------------
-- Penanda konsumsi event khusus rank. processed_at global di activity_events
-- tidak dipakai sebagai penanda rank.
-- ---------------------------------------------------------------------------

create table public.rank_event_log (
  event_id uuid primary key references public.activity_events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('processed', 'failed')),
  attempts integer not null default 1 check (attempts > 0),
  error text,
  processed_at timestamptz not null default now()
);

comment on table public.rank_event_log is
  'Penanda konsumsi event rank. Baris failed tidak menghalangi event lain dan dicoba ulang pada panggilan berikutnya.';

create index rank_event_log_user_idx
  on public.rank_event_log (user_id, status, processed_at desc);

-- ---------------------------------------------------------------------------
-- Ringkasan hasil per pengguna/lift. Hanya menyimpan id record pemenang;
-- tier dan selisih kg dihitung saat dibaca.
-- ---------------------------------------------------------------------------

create table public.rank_summary (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lift text not null check (lift in ('squat', 'bench', 'deadlift')),
  active_record_id uuid references public.lift_records (id) on delete set null,
  alltime_record_id uuid references public.lift_records (id) on delete set null,
  pending_record_id uuid references public.lift_records (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (user_id, lift)
);

comment on table public.rank_summary is
  'Hasil rank aktif (180 hari), rekor sepanjang waktu, dan kandidat yang menunggu konfirmasi.';

-- ---------------------------------------------------------------------------
-- Epley: 1 repetisi memakai beban, 2-10 memakai rumus, di luar itu null.
-- ---------------------------------------------------------------------------

create function public.rank_e1rm(p_weight numeric, p_reps integer)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when p_weight is null or p_weight <= 0 then null
    when p_reps is null or p_reps < 1 or p_reps > 10 then null
    when p_reps = 1 then p_weight
    else (p_weight * (30 + p_reps)) / 30
  end;
$$;

comment on function public.rank_e1rm(numeric, integer) is
  'Epley e1RM: 1 repetisi sama dengan beban, 2-10 memakai w * (1 + r/30), 11+ tidak dihitung.';

-- ---------------------------------------------------------------------------
-- Pembanding urutan event. recorded_at dulu; saat seri, delete menang; lalu
-- created_at; terakhir id event supaya urutan selalu deterministik.
-- ---------------------------------------------------------------------------

create function public.rank_event_is_newer(
  p_recorded_at timestamptz,
  p_created_at timestamptz,
  p_event_id uuid,
  p_type text,
  p_last_recorded_at timestamptz,
  p_last_created_at timestamptz,
  p_last_event_id uuid,
  p_last_type text
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_last_recorded_at is null then true
    when p_recorded_at > p_last_recorded_at then true
    when p_recorded_at < p_last_recorded_at then false
    when p_type = 'workout.deleted' and p_last_type is distinct from 'workout.deleted'
      then true
    when p_type is distinct from 'workout.deleted' and p_last_type = 'workout.deleted'
      then false
    when p_created_at > p_last_created_at then true
    when p_created_at < p_last_created_at then false
    else p_event_id > p_last_event_id
  end;
$$;

comment on function public.rank_event_is_newer(
  timestamptz, timestamptz, uuid, text, timestamptz, timestamptz, uuid, text
) is
  'Urutan event rank: recorded_at, delete menang saat seri, created_at, lalu id.';

-- ---------------------------------------------------------------------------
-- Terapkan workout.saved: simpan set unik agar kandidat di bawah lonjakan
-- masih dapat dihitung. Bodyweight null berarti tidak ada ratio; payload rusak melempar error
-- supaya dicatat gagal dan dicoba ulang.
-- ---------------------------------------------------------------------------

create function public.rank_apply_saved(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.activity_events%rowtype;
  v_bodyweight numeric;
  v_lifts jsonb;
  v_entry jsonb;
  v_first_saved_at timestamptz;
begin
  select * into v_event
  from public.activity_events
  where id = p_event_id;

  if not found then
    raise exception using message = 'event_not_found';
  end if;

  if v_event.type <> 'workout.saved' then
    raise exception using message = 'not_workout_saved';
  end if;

  if v_event.payload ? 'bodyweight_kg'
    and jsonb_typeof(v_event.payload -> 'bodyweight_kg') not in ('number', 'null')
  then
    raise exception using message = 'invalid_bodyweight';
  end if;

  v_bodyweight := (v_event.payload ->> 'bodyweight_kg')::numeric;

  if v_bodyweight is not null
    and (v_bodyweight <= 0 or v_bodyweight > 500)
  then
    raise exception using message = 'invalid_bodyweight';
  end if;

  v_lifts := v_event.payload -> 'lifts';

  if v_lifts is null or jsonb_typeof(v_lifts) <> 'array' then
    raise exception using message = 'invalid_lifts';
  end if;

  for v_entry in select value from jsonb_array_elements(v_lifts) loop
    if jsonb_typeof(v_entry) <> 'object'
      or jsonb_typeof(v_entry -> 'lift') <> 'string'
      or (v_entry ->> 'lift') not in ('squat', 'bench', 'deadlift')
      or jsonb_typeof(v_entry -> 'weight_kg') <> 'number'
      or jsonb_typeof(v_entry -> 'reps') <> 'number'
    then
      raise exception using message = 'invalid_lift_entry';
    end if;

    if (v_entry ->> 'reps')::numeric <> trunc((v_entry ->> 'reps')::numeric) then
      raise exception using message = 'invalid_lift_entry';
    end if;
  end loop;

  select min(e.created_at) into v_first_saved_at
  from public.activity_events e
  where e.user_id = v_event.user_id and e.source_id = v_event.source_id
    and e.type = 'workout.saved';

  -- Material edits need a new ID so a stale confirmation cannot approve them.
  delete from public.lift_records
  where user_id = v_event.user_id and source_id = v_event.source_id
    and (bodyweight_kg is distinct from v_bodyweight::numeric(5,2)
      or achieved_at is distinct from (v_event.local_date::timestamp at time zone 'UTC'));

  if v_bodyweight is not null then
    insert into public.lift_records (
      user_id, source_id, lift, event_id, weight_kg, reps,
      bodyweight_kg, e1rm_kg, ratio, achieved_at, event_created_at
    )
    select distinct
      v_event.user_id,
      v_event.source_id,
      t.lift,
      v_event.id,
      t.weight_kg,
      t.reps,
      v_bodyweight,
      t.e1rm_kg,
      round(t.e1rm_kg / v_bodyweight, 3),
      v_event.local_date::timestamp at time zone 'UTC',
      v_first_saved_at
    from (
      select
        (e.value ->> 'lift')::text as lift,
        (e.value ->> 'weight_kg')::numeric(6, 2) as weight_kg,
        (e.value ->> 'reps')::integer as reps,
        public.rank_e1rm(
          (e.value ->> 'weight_kg')::numeric,
          (e.value ->> 'reps')::integer
        ) as e1rm_kg
      from jsonb_array_elements(v_lifts) as e(value)
    ) t
    where t.e1rm_kg is not null
    on conflict (user_id, source_id, lift, weight_kg, reps) do update set
      event_id = excluded.event_id,
      weight_kg = excluded.weight_kg,
      reps = excluded.reps,
      bodyweight_kg = excluded.bodyweight_kg,
      e1rm_kg = excluded.e1rm_kg,
      ratio = excluded.ratio,
      achieved_at = excluded.achieved_at,
      event_created_at = excluded.event_created_at;
  end if;

  delete from public.lift_records
  where user_id = v_event.user_id
    and source_id = v_event.source_id
    and event_id <> v_event.id;

  insert into public.rank_sources (
    user_id, source_id, last_event_id, last_type,
    last_recorded_at, last_created_at, deleted, updated_at
  )
  values (
    v_event.user_id, v_event.source_id, v_event.id, v_event.type,
    v_event.recorded_at, v_event.created_at, false, now()
  )
  on conflict (user_id, source_id) do update
    set
      last_event_id = excluded.last_event_id,
      last_type = excluded.last_type,
      last_recorded_at = excluded.last_recorded_at,
      last_created_at = excluded.last_created_at,
      deleted = false,
      updated_at = now();
end;
$$;

comment on function public.rank_apply_saved(uuid) is
  'Menulis kandidat record per lift dari satu event workout.saved; internal processor.';

-- ---------------------------------------------------------------------------
-- Terapkan workout.deleted: buang record sumber dan simpan tombstone.
-- ---------------------------------------------------------------------------

create function public.rank_apply_deleted(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.activity_events%rowtype;
begin
  select * into v_event
  from public.activity_events
  where id = p_event_id;

  if not found then
    raise exception using message = 'event_not_found';
  end if;

  if v_event.type <> 'workout.deleted' then
    raise exception using message = 'not_workout_deleted';
  end if;

  delete from public.lift_records
  where user_id = v_event.user_id
    and source_id = v_event.source_id;

  insert into public.rank_sources (
    user_id, source_id, last_event_id, last_type,
    last_recorded_at, last_created_at, deleted, updated_at
  )
  values (
    v_event.user_id, v_event.source_id, v_event.id, v_event.type,
    v_event.recorded_at, v_event.created_at, true, now()
  )
  on conflict (user_id, source_id) do update
    set
      last_event_id = excluded.last_event_id,
      last_type = excluded.last_type,
      last_recorded_at = excluded.last_recorded_at,
      last_created_at = excluded.last_created_at,
      deleted = true,
      updated_at = now();
end;
$$;

comment on function public.rank_apply_deleted(uuid) is
  'Membuang record sumber dan menyimpan tombstone; internal processor.';

-- ---------------------------------------------------------------------------
-- Processor per pengguna. Hanya event workout yang dikonsumsi. Event gagal
-- dicatat failed dan otomatis dicoba ulang pada panggilan berikutnya; event
-- yang sudah processed tidak pernah diambil lagi.
-- ---------------------------------------------------------------------------

create function public.rank_process_user(p_user_id uuid, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event record;
  v_last public.rank_sources%rowtype;
  v_handled integer := 0;
  v_limit integer := least(greatest(coalesce(p_limit, 200), 1), 1000);
begin
  if p_user_id is null then
    raise exception using message = 'user_required';
  end if;

  -- Serialize the event check and write, including sources that have no row yet.
  perform pg_advisory_xact_lock(hashtextextended('gymapp.rank:' || p_user_id::text, 0));

  for v_event in
    select e.*
    from public.activity_events e
    where e.user_id = p_user_id
      and e.type in ('workout.saved', 'workout.deleted')
      and not exists (
        select 1
        from public.rank_event_log l
        where l.event_id = e.id
          and l.status = 'processed'
      )
    order by e.created_at, e.id
    limit v_limit
  loop
    v_handled := v_handled + 1;

    begin
      select * into v_last
      from public.rank_sources s
      where s.user_id = v_event.user_id
        and s.source_id = v_event.source_id;

      if found and not public.rank_event_is_newer(
        v_event.recorded_at,
        v_event.created_at,
        v_event.id,
        v_event.type,
        v_last.last_recorded_at,
        v_last.last_created_at,
        v_last.last_event_id,
        v_last.last_type
      ) then
        insert into public.rank_event_log (
          event_id, user_id, status, attempts, error, processed_at
        )
        values (v_event.id, v_event.user_id, 'processed', 1, null, now())
        on conflict (event_id) do update
          set
            status = 'processed',
            attempts = rank_event_log.attempts + 1,
            error = null,
            processed_at = now();
      else
        if v_event.type = 'workout.saved' then
          perform public.rank_apply_saved(v_event.id);
        else
          perform public.rank_apply_deleted(v_event.id);
        end if;

        insert into public.rank_event_log (
          event_id, user_id, status, attempts, error, processed_at
        )
        values (v_event.id, v_event.user_id, 'processed', 1, null, now())
        on conflict (event_id) do update
          set
            status = 'processed',
            attempts = rank_event_log.attempts + 1,
            error = null,
            processed_at = now();
      end if;
    exception when others then
      insert into public.rank_event_log (
        event_id, user_id, status, attempts, error, processed_at
      )
      values (v_event.id, v_event.user_id, 'failed', 1, sqlerrm, now())
      on conflict (event_id) do update
        set
          status = 'failed',
          attempts = rank_event_log.attempts + 1,
          error = sqlerrm,
          processed_at = now();
    end;
  end loop;

  if v_handled > 0 then
    perform public.recompute_rank_for_user(p_user_id);
  end if;

  return v_handled;
end;
$$;

comment on function public.rank_process_user(uuid, integer) is
  'Memproses event workout milik satu pengguna secara deterministik dan idempoten.';

-- ---------------------------------------------------------------------------
-- Pintu masuk klien dan pekerja layanan.
-- ---------------------------------------------------------------------------

create function public.process_my_rank_events(p_limit integer default 200)
returns integer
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

  return public.rank_process_user(v_uid, p_limit);
end;
$$;

comment on function public.process_my_rank_events(integer) is
  'Memproses event workout milik pemanggil. Tidak pernah menyentuh pengguna lain.';

create function public.process_rank_events(p_limit integer default 500)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_total integer := 0;
begin
  for v_user in
    select distinct e.user_id
    from public.activity_events e
    where e.type in ('workout.saved', 'workout.deleted')
    order by e.user_id
  loop
    v_total := v_total + public.rank_process_user(v_user, p_limit);
  end loop;

  return v_total;
end;
$$;

comment on function public.process_rank_events(integer) is
  'Memproses event workout semua pengguna; hanya untuk service_role atau pekerja terjadwal.';

-- ---------------------------------------------------------------------------
-- Tier dari ambang PRD. Gender lain atau kosong selalu Unranked; tidak ada
-- fallback diam-diam ke ambang pria/wanita.
-- ---------------------------------------------------------------------------

create function public.rank_tier_for_ratio(
  p_gender text,
  p_lift text,
  p_ratio numeric
)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_gender is null or p_gender not in ('male', 'female') then 'Unranked'
    when p_ratio is null then 'Unranked'
    else coalesce(
      (
        select t.tier
        from public.rank_thresholds t
        where t.gender = p_gender
          and t.lift = p_lift
          and t.min_ratio <= p_ratio
        order by t.min_ratio desc
        limit 1
      ),
      'Iron'
    )
  end;
$$;

comment on function public.rank_tier_for_ratio(text, text, numeric) is
  'Tier tertinggi yang tercapai; di bawah Bronze menjadi Iron, tanpa rasio atau gender tidak didukung menjadi Unranked.';

-- ---------------------------------------------------------------------------
-- Potongan JSON untuk satu record. Record yang tidak ditemukan menghasilkan
-- null supaya bentuk payload tetap stabil.
-- ---------------------------------------------------------------------------

create function public.rank_record_payload(p_record_id uuid, p_gender text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'record_id', r.id,
    'tier', public.rank_tier_for_ratio(p_gender, r.lift, r.ratio),
    'ratio', r.ratio,
    'e1rm_kg', r.e1rm_kg,
    'weight_kg', r.weight_kg,
    'reps', r.reps,
    'bodyweight_kg', r.bodyweight_kg,
    'achieved_at', r.achieved_at,
    'confirmed_at', r.confirmed_at
  )
  from public.lift_records r
  where r.id = p_record_id;
$$;

comment on function public.rank_record_payload(uuid, text) is
  'Payload record rank yang aman dibaca klien; tier mengikuti gender pemilik.';

create function public.rank_next_tier_payload(p_record_id uuid, p_gender text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'tier', t.tier,
    'target_ratio', t.min_ratio,
    'gap_kg', round(t.min_ratio * r.bodyweight_kg - r.e1rm_kg, 2)
  )
  from public.lift_records r
  join public.rank_thresholds t
    on t.gender = p_gender
   and t.lift = r.lift
   and t.min_ratio > r.ratio
  where r.id = p_record_id
    and p_gender in ('male', 'female')
  order by t.min_ratio
  limit 1;
$$;

comment on function public.rank_next_tier_payload(uuid, text) is
  'Tier berikut dan sisa kg dari e1RM record aktif; null bila sudah Elite atau gender tidak didukung.';

create function public.rank_pending_payload(p_record_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'record_id', r.id,
    'e1rm_kg', r.e1rm_kg,
    'ratio', r.ratio,
    'achieved_at', r.achieved_at
  )
  from public.lift_records r
  where r.id = p_record_id;
$$;

comment on function public.rank_pending_payload(uuid) is
  'Kandidat lonjakan yang menunggu konfirmasi pemilik.';

-- ---------------------------------------------------------------------------
-- Hitung ulang ringkasan. Record dipindai kronologis; lonjakan lebih dari 20%
-- dari rekor yang sudah diterima ditahan sampai dikonfirmasi.
-- ---------------------------------------------------------------------------

create function public.recompute_rank_for_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lift text;
  v_record record;
  v_best_e1rm numeric;
  v_best_record_id uuid;
  v_active_ratio numeric;
  v_active_record_id uuid;
  v_pending_record_id uuid;
  v_today date;
begin
  if p_user_id is null then
    raise exception using message = 'user_required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('gymapp.rank:' || p_user_id::text, 0));

  select (now() at time zone coalesce(t.name, 'UTC'))::date into v_today
  from public.profiles p
  left join pg_timezone_names t on t.name = p.timezone
  where p.id = p_user_id;

  delete from public.rank_summary
  where user_id = p_user_id;

  foreach v_lift in array array['squat', 'bench', 'deadlift'] loop
    v_best_e1rm := null;
    v_best_record_id := null;
    v_active_ratio := null;
    v_active_record_id := null;
    v_pending_record_id := null;

    for v_record in
      select r.id, public.rank_e1rm(r.weight_kg, r.reps) as e1rm_kg,
        r.ratio, r.achieved_at, r.confirmed_at
      from public.lift_records r
      where r.user_id = p_user_id
        and r.lift = v_lift
      order by r.achieved_at, r.event_created_at, r.source_id, e1rm_kg desc, r.weight_kg desc, r.reps desc
    loop
      if v_record.confirmed_at is null
        and v_best_e1rm is not null
        and v_record.e1rm_kg > v_best_e1rm * 1.2
      then
        if v_pending_record_id is null then
          v_pending_record_id := v_record.id;
        end if;
        continue;
      end if;

      if v_best_e1rm is null or v_record.e1rm_kg > v_best_e1rm then
        v_best_e1rm := v_record.e1rm_kg;
        v_best_record_id := v_record.id;
      end if;

      if (v_record.achieved_at at time zone 'UTC')::date
           between v_today - 180 and v_today
        and (v_active_ratio is null or v_record.ratio > v_active_ratio)
      then
        v_active_ratio := v_record.ratio;
        v_active_record_id := v_record.id;
      end if;
    end loop;

    insert into public.rank_summary (
      user_id, lift, active_record_id, alltime_record_id,
      pending_record_id, updated_at
    )
    values (
      p_user_id, v_lift, v_active_record_id, v_best_record_id,
      v_pending_record_id, now()
    )
    on conflict (user_id, lift) do update
      set
        active_record_id = excluded.active_record_id,
        alltime_record_id = excluded.alltime_record_id,
        pending_record_id = excluded.pending_record_id,
        updated_at = now();
  end loop;
end;
$$;

comment on function public.recompute_rank_for_user(uuid) is
  'Menghitung rank aktif 180 hari, rekor sepanjang waktu, dan pending >20% secara deterministik.';

-- ---------------------------------------------------------------------------
-- Baca rank milik pemanggil. Processor dan hitung ulang dijalankan lebih dulu
-- supaya klien selalu membaca hasil terbaru tanpa menulis tabel rank.
-- ---------------------------------------------------------------------------

create function public.get_my_rank()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_gender text;
  v_policy text;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  perform public.process_my_rank_events(200);
  perform public.recompute_rank_for_user(v_uid);

  select p.gender
  into v_gender
  from public.profiles p
  where p.id = v_uid;

  v_policy := case
    when v_gender in ('male', 'female') then 'standard'
    when v_gender is null then 'missing_gender'
    else 'unsupported_gender'
  end;

  select jsonb_build_object(
    'gender', v_gender,
    'policy', v_policy,
    'active_window_days', 180,
    'generated_at', now(),
    'lifts', coalesce(
      jsonb_agg(
        jsonb_build_object(
          'lift', l.lift,
          'active', public.rank_record_payload(s.active_record_id, v_gender),
          'all_time', public.rank_record_payload(s.alltime_record_id, v_gender),
          'next_tier', public.rank_next_tier_payload(s.active_record_id, v_gender),
          'pending', public.rank_pending_payload(s.pending_record_id)
        )
        order by l.ordinal
      ),
      '[]'::jsonb
    )
  )
  into v_result
  from (
    values ('squat'::text, 1), ('bench'::text, 2), ('deadlift'::text, 3)
  ) as l(lift, ordinal)
  left join public.rank_summary s
    on s.user_id = v_uid
   and s.lift = l.lift;

  return v_result;
end;
$$;

comment on function public.get_my_rank() is
  'Memproses event lalu mengembalikan snapshot rank pemanggil: gender, policy, tiga lift, dan pending.';

-- ---------------------------------------------------------------------------
-- Konfirmasi hanya oleh pemilik record.
-- ---------------------------------------------------------------------------

create function public.confirm_rank_record(p_record_id uuid)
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

  if p_record_id is null then
    raise exception using message = 'record_required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('gymapp.rank:' || v_uid::text, 0));

  update public.lift_records r
  set confirmed_at = coalesce(r.confirmed_at, now())
  where r.id = p_record_id
    and r.user_id = v_uid;

  if not found then
    raise exception using message = 'record_not_found';
  end if;

  perform public.recompute_rank_for_user(v_uid);
end;
$$;

comment on function public.confirm_rank_record(uuid) is
  'Mengonfirmasi lonjakan e1RM milik pemanggil saja, lalu menghitung ulang rank.';

-- ---------------------------------------------------------------------------
-- RLS dan izin. Tabel rank privat; klien hanya membaca miliknya sendiri.
-- ---------------------------------------------------------------------------

alter table public.rank_thresholds enable row level security;
alter table public.lift_records enable row level security;
alter table public.rank_sources enable row level security;
alter table public.rank_event_log enable row level security;
alter table public.rank_summary enable row level security;

create policy "rank_thresholds_select_authenticated"
  on public.rank_thresholds for select
  to authenticated
  using (true);

create policy "lift_records_select_own"
  on public.lift_records for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "rank_sources_select_own"
  on public.rank_sources for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "rank_event_log_select_own"
  on public.rank_event_log for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "rank_summary_select_own"
  on public.rank_summary for select
  to authenticated
  using (user_id = (select auth.uid()));

grant select on public.rank_thresholds to authenticated;
grant select on public.lift_records to authenticated;
grant select on public.rank_sources to authenticated;
grant select on public.rank_event_log to authenticated;
grant select on public.rank_summary to authenticated;

revoke insert, update, delete on public.rank_thresholds from anon, authenticated;
revoke insert, update, delete on public.lift_records from anon, authenticated;
revoke insert, update, delete on public.rank_sources from anon, authenticated;
revoke insert, update, delete on public.rank_event_log from anon, authenticated;
revoke insert, update, delete on public.rank_summary from anon, authenticated;

revoke all on function public.rank_e1rm(numeric, integer) from public, anon;
grant execute on function public.rank_e1rm(numeric, integer) to authenticated, service_role;

revoke all on function public.rank_event_is_newer(
  timestamptz, timestamptz, uuid, text, timestamptz, timestamptz, uuid, text
) from public, anon, authenticated;
grant execute on function public.rank_event_is_newer(
  timestamptz, timestamptz, uuid, text, timestamptz, timestamptz, uuid, text
) to service_role;

revoke all on function public.rank_apply_saved(uuid) from public, anon, authenticated;
grant execute on function public.rank_apply_saved(uuid) to service_role;

revoke all on function public.rank_apply_deleted(uuid) from public, anon, authenticated;
grant execute on function public.rank_apply_deleted(uuid) to service_role;

revoke all on function public.rank_process_user(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.rank_process_user(uuid, integer) to service_role;

revoke all on function public.process_my_rank_events(integer) from public, anon;
grant execute on function public.process_my_rank_events(integer)
  to authenticated, service_role;

revoke all on function public.process_rank_events(integer) from public, anon, authenticated;
grant execute on function public.process_rank_events(integer) to service_role;

revoke all on function public.rank_tier_for_ratio(text, text, numeric)
  from public, anon, authenticated;
grant execute on function public.rank_tier_for_ratio(text, text, numeric) to service_role;

revoke all on function public.rank_record_payload(uuid, text)
  from public, anon, authenticated;
grant execute on function public.rank_record_payload(uuid, text) to service_role;

revoke all on function public.rank_next_tier_payload(uuid, text)
  from public, anon, authenticated;
grant execute on function public.rank_next_tier_payload(uuid, text) to service_role;

revoke all on function public.rank_pending_payload(uuid)
  from public, anon, authenticated;
grant execute on function public.rank_pending_payload(uuid) to service_role;

revoke all on function public.recompute_rank_for_user(uuid)
  from public, anon, authenticated;
grant execute on function public.recompute_rank_for_user(uuid) to service_role;

revoke all on function public.get_my_rank() from public, anon;
grant execute on function public.get_my_rank() to authenticated, service_role;

revoke all on function public.confirm_rank_record(uuid) from public, anon;
grant execute on function public.confirm_rank_record(uuid) to authenticated, service_role;
