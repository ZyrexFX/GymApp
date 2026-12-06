-- Fase 0 — fungsi fondasi dan kontrak bersama.
-- Isi stub di sini sengaja mengembalikan nilai kosong; Dev A/Dev B
-- menggantinya lewat migrasi baru tanpa mengubah nama kontrak.

-- ---------------------------------------------------------------------------
-- Profil otomatis saat pendaftaran
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_candidate text;
  v_suffix text;
  v_n integer := 2;
  v_locale text;
  v_timezone text;
  v_display_name text;
begin
  v_base := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  v_base := regexp_replace(v_base, '[^a-z0-9_]', '', 'g');
  v_base := left(v_base, 20);

  if char_length(v_base) < 3 then
    v_base := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  v_candidate := v_base;
  while exists (select 1 from public.profiles p where p.username = v_candidate) loop
    v_suffix := v_n::text;
    v_candidate := left(v_base, 20 - char_length(v_suffix)) || v_suffix;
    v_n := v_n + 1;
  end loop;

  v_locale := coalesce(new.raw_user_meta_data ->> 'locale', 'en');
  if v_locale not in ('id', 'en') then
    v_locale := 'en';
  end if;

  v_timezone := coalesce(new.raw_user_meta_data ->> 'timezone', 'UTC');
  if char_length(v_timezone) < 1 or char_length(v_timezone) > 64 then
    v_timezone := 'UTC';
  end if;

  v_display_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  v_display_name := left(v_display_name, 50);

  insert into public.profiles (id, username, display_name, locale, timezone)
  values (new.id, v_candidate, v_display_name, v_locale, v_timezone);

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'Membuat public.profiles saat auth.users bertambah. Username dari metadata atau dibuat otomatis.';

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Validasi username (dipakai layar daftar sebelum akun dibuat)
-- ---------------------------------------------------------------------------

create function public.is_username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when candidate is null then false
    when lower(candidate) !~ '^[a-z0-9_]{3,20}$' then false
    else not exists (
      select 1 from public.profiles p where p.username = lower(candidate)
    )
  end;
$$;

comment on function public.is_username_available(text) is
  'Cek ketersediaan username. Aman dipanggil sebelum login; tidak membocorkan data profil lain.';

grant execute on function public.is_username_available(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Kontrak pertemanan (stub Dev A)
-- ---------------------------------------------------------------------------

create function public.is_friend(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select false;
$$;

comment on function public.is_friend(uuid, uuid) is
  'STUB fase 0. Dev A mengganti isi fungsi di branch feat/a-friends; nama dan signature tidak berubah.';

create function public.is_blocked(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select false;
$$;

comment on function public.is_blocked(uuid, uuid) is
  'STUB fase 0. Dev A mengganti isi fungsi di branch feat/a-friends; nama dan signature tidak berubah.';

grant execute on function public.is_friend(uuid, uuid) to authenticated;
grant execute on function public.is_blocked(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Kartu profil publik (stub Dev B)
-- ---------------------------------------------------------------------------

-- security_invoker = false disengaja: view hanya mengekspos kolom publik,
-- sementara public.profiles tetap privat lewat RLS.
create view public.public_profile_cards
with (security_barrier = true, security_invoker = false)
as
select
  p.id as user_id,
  p.username,
  p.display_name,
  p.avatar_url,
  1::integer as level,
  null::text as title,
  null::text as frame_key,
  null::text as squat_tier,
  null::text as bench_tier,
  null::text as deadlift_tier,
  case
    when p.id = (select auth.uid()) or public.is_friend((select auth.uid()), p.id) then 0
    else null
  end as streak
from public.profiles p;

comment on view public.public_profile_cards is
  'STUB fase 0. Dev B mengganti level, title, frame, tier, dan streak dengan data nyata di branch feat/b-profile.';

grant select on public.public_profile_cards to authenticated;

-- ---------------------------------------------------------------------------
-- Jaring pengaman bila trigger pendaftaran gagal membuat profil
-- ---------------------------------------------------------------------------

create function public.ensure_my_profile()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_base text;
  v_candidate text;
  v_suffix text;
  v_n integer := 2;
  v_email text;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  if exists (select 1 from public.profiles p where p.id = v_uid) then
    return v_uid;
  end if;

  v_email := coalesce(auth.jwt() ->> 'email', '');
  v_base := lower(split_part(v_email, '@', 1));
  v_base := regexp_replace(v_base, '[^a-z0-9_]', '_', 'g');
  v_base := left(nullif(v_base, ''), 16);
  if v_base is null or char_length(v_base) < 3 then
    v_base := 'athlete';
  end if;

  v_candidate := v_base;
  while exists (select 1 from public.profiles p where p.username = v_candidate) loop
    v_suffix := v_n::text;
    v_candidate := left(v_base, 20 - char_length(v_suffix)) || v_suffix;
    v_n := v_n + 1;
  end loop;

  insert into public.profiles (id, username, locale, timezone)
  values (v_uid, v_candidate, 'en', 'UTC')
  on conflict (id) do nothing;

  return v_uid;
end;
$$;

comment on function public.ensure_my_profile() is
  'Membuat profil minimal bila trigger auth gagal. Hanya untuk pengguna yang sedang login.';

grant execute on function public.ensure_my_profile() to authenticated;

-- ---------------------------------------------------------------------------
-- Simpan onboarding secara atomik (profil + berat badan awal)
-- ---------------------------------------------------------------------------

create function public.complete_onboarding(
  p_gender text,
  p_birth_date date,
  p_height_cm numeric,
  p_weight_kg numeric,
  p_activity_level text,
  p_goal text,
  p_timezone text,
  p_health_flags boolean,
  p_health_consent boolean,
  p_local_date date,
  p_recorded_at timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  if p_health_consent is not true then
    raise exception using message = 'health_consent_required';
  end if;

  if p_birth_date is null
    or p_birth_date > (current_date - interval '18 years')::date then
    raise exception using message = 'age_restricted';
  end if;

  update public.profiles
  set
    gender = p_gender,
    birth_date = p_birth_date,
    height_cm = p_height_cm,
    activity_level = p_activity_level,
    goal = p_goal,
    timezone = p_timezone,
    health_flags = coalesce(p_health_flags, false),
    health_consent_at = now(),
    onboarded_at = now()
  where id = v_uid;

  if not found then
    raise exception using message = 'profile_not_found';
  end if;

  insert into public.body_weights (
    user_id, weight_kg, measured_at, local_date, recorded_at, source
  )
  values (
    v_uid, p_weight_kg, p_recorded_at, p_local_date, p_recorded_at, 'onboarding'
  );
end;
$$;

comment on function public.complete_onboarding is
  'Menyimpan onboarding dan berat badan awal dalam satu transaksi. Menolak pengguna di bawah 18 tahun.';

grant execute on function public.complete_onboarding(
  text, date, numeric, numeric, text, text, text, boolean, boolean, date, timestamptz
) to authenticated;

-- ---------------------------------------------------------------------------
-- Event weight.logged otomatis saat berat badan dicatat
-- ---------------------------------------------------------------------------

create function public.log_weight_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.activity_events (
    user_id, type, source_id, local_date, recorded_at, payload
  )
  values (
    new.user_id,
    'weight.logged',
    new.id::text,
    new.local_date,
    coalesce(new.recorded_at, now()),
    jsonb_build_object('weight_kg', new.weight_kg)
  );
  return new;
end;
$$;

comment on function public.log_weight_event() is
  'Menulis activity_events weight.logged setiap baris body_weights baru. Klien tidak boleh menulis event langsung.';

create trigger body_weights_log_event
  after insert on public.body_weights
  for each row execute function public.log_weight_event();

revoke all on function public.log_weight_event() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Hapus akun (wajib untuk App Store dan UU PDP)
-- ---------------------------------------------------------------------------

create function public.delete_my_account()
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

  -- File storage dihapus dari klien lebih dulu; baris metadata dibersihkan di sini.
  delete from storage.objects o
  where o.bucket_id = 'avatars'
    and (storage.foldername(o.name))[1] = v_uid::text;

  delete from auth.users u where u.id = v_uid;
end;
$$;

comment on function public.delete_my_account() is
  'Menghapus auth user; profiles, body_weights, dan activity_events ikut terhapus lewat cascade.';

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
