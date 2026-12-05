-- Fase 0 — tabel fondasi yang dipakai bersama Dev A dan Dev B.
-- Semua data turunan ikut terhapus lewat foreign key ke public.profiles,
-- dan public.profiles ikut terhapus saat auth.users dihapus.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique
    check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text
    check (display_name is null or char_length(display_name) between 1 and 50),
  avatar_url text,
  locale text not null default 'en'
    check (locale in ('id', 'en')),
  timezone text not null default 'UTC'
    check (char_length(timezone) between 1 and 64),
  gender text
    check (gender in ('male', 'female', 'other')),
  birth_date date
    check (birth_date is null or birth_date > date '1900-01-01'),
  height_cm numeric(5, 1)
    check (height_cm is null or height_cm between 50 and 250),
  activity_level text
    check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  goal text
    check (goal in ('cutting', 'maintenance', 'bulking')),
  health_consent_at timestamptz,
  health_flags boolean not null default false,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Data privat pengguna. Kolom publik hanya diekspos lewat view public_profile_cards.';
comment on column public.profiles.avatar_url is
  'Path objek di bucket storage avatars (bukan URL publik). Resolve dengan signed URL.';
comment on column public.profiles.health_flags is
  'Jawaban ya/tidak untuk hamil, menyusui, atau kondisi medis. Menonaktifkan target otomatis.';
comment on column public.profiles.timezone is
  'Zona waktu IANA, dipakai untuk pergantian hari, streak, dan store.';

create table public.body_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  weight_kg numeric(5, 2) not null
    check (weight_kg between 20 and 500),
  measured_at timestamptz not null default now(),
  local_date date not null,
  recorded_at timestamptz not null default now(),
  source text not null default 'manual'
    check (source in ('manual', 'onboarding', 'import')),
  created_at timestamptz not null default now()
);

comment on table public.body_weights is
  'Riwayat berat badan. Setiap baris baru menulis satu event weight.logged.';

create index body_weights_user_measured_idx
  on public.body_weights (user_id, measured_at desc);

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in (
    'workout.saved',
    'workout.deleted',
    'cardio.saved',
    'cardio.deleted',
    'food_day.updated',
    'weight.logged',
    'reaction.given'
  )),
  source_id text not null,
  local_date date not null,
  recorded_at timestamptz not null,
  created_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(payload) = 'object'),
  processed_at timestamptz
);

comment on table public.activity_events is
  'Kontrak Dev A -> Dev B. Klien hanya boleh membaca event miliknya; penulisan lewat trigger/fungsi server.';

create index activity_events_unprocessed_idx
  on public.activity_events (created_at)
  where processed_at is null;

create index activity_events_user_type_idx
  on public.activity_events (user_id, type, created_at desc);

-- updated_at otomatis.
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Row Level Security.
alter table public.profiles enable row level security;
alter table public.body_weights enable row level security;
alter table public.activity_events enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "body_weights_select_own"
  on public.body_weights for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "body_weights_insert_own"
  on public.body_weights for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "body_weights_update_own"
  on public.body_weights for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "body_weights_delete_own"
  on public.body_weights for delete
  to authenticated
  using (user_id = (select auth.uid()));

create policy "activity_events_select_own"
  on public.activity_events for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Event hanya ditulis server (trigger Dev A atau processor Dev B).
revoke insert, update, delete on public.activity_events from anon, authenticated;
