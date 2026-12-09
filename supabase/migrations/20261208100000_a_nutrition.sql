-- Fase 1 - Dev A: target nutrisi dan diary makanan.
-- Target dihitung server dari profil dan berat terakhir. Entri makanan menyimpan
-- salinan nilai gizi supaya riwayat tidak berubah saat katalog diedit.
-- Penulisan lewat RPC agar activity_events selalu mengikuti kontrak Dev A -> Dev B.

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------

create table public.nutrition_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  goal text not null
    check (goal in ('cutting', 'maintenance', 'bulking')),
  activity_level text not null
    check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  weight_kg numeric(5, 2) not null
    check (weight_kg between 20 and 500),
  height_cm numeric(5, 1) not null
    check (height_cm between 50 and 250),
  age_years integer not null
    check (age_years between 18 and 120),
  bmi numeric(5, 1) not null
    check (bmi between 1 and 9999),
  protein_reference_kg numeric(5, 2) not null
    check (protein_reference_kg between 20 and 500),
  bmr_kcal integer not null
    check (bmr_kcal between 1 and 10000),
  tdee_kcal integer not null
    check (tdee_kcal between 1 and 20000),
  calories_kcal integer not null
    check (calories_kcal between 1 and 20000),
  protein_g integer not null
    check (protein_g between 0 and 1000),
  fat_g integer not null
    check (fat_g between 0 and 1000),
  carbs_g integer not null
    check (carbs_g between 0 and 2000),
  clamped_to_bmr boolean not null default false,
  computed_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nutrition_targets_calories_not_below_bmr
    check (calories_kcal >= bmr_kcal)
);

comment on table public.nutrition_targets is
  'Target kalori dan makro otomatis per pengguna. Baris tidak dibuat untuk pengguna dengan health_flags aktif atau usia di bawah 18.';
comment on column public.nutrition_targets.protein_reference_kg is
  'Berat acuan protein; dibatasi pada berat BMI 25 bila BMI 30 atau lebih.';

create table public.nutrition_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  hide_calories boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.nutrition_preferences is
  'Preferensi tampilan nutrisi. Sembunyikan angka kalori tetap menyimpan makro.';

create table public.food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  food_id uuid references public.foods (id) on delete set null,
  source text not null
    check (source in ('usda', 'recipe', 'custom')),
  meal_slot text not null
    check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  name_en text not null default '',
  name_id text not null default '',
  quantity_g numeric(7, 2) not null
    check (quantity_g between 0.1 and 5000),
  serving_label_en text,
  serving_label_id text,
  kcal_per_100g numeric(7, 2) not null
    check (kcal_per_100g between 0 and 1000),
  protein_per_100g numeric(6, 2) not null
    check (protein_per_100g between 0 and 200),
  carbs_per_100g numeric(6, 2) not null
    check (carbs_per_100g between 0 and 200),
  fat_per_100g numeric(6, 2) not null
    check (fat_per_100g between 0 and 200),
  fiber_per_100g numeric(6, 2) not null default 0
    check (fiber_per_100g between 0 and 200),
  kcal numeric(8, 2) not null
    check (kcal between 0 and 50000),
  protein_g numeric(7, 2) not null
    check (protein_g between 0 and 10000),
  carbs_g numeric(7, 2) not null
    check (carbs_g between 0 and 10000),
  fat_g numeric(7, 2) not null
    check (fat_g between 0 and 10000),
  fiber_g numeric(7, 2) not null
    check (fiber_g between 0 and 10000),
  local_date date not null,
  recorded_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint food_entries_name_present check (
    length(btrim(name_en)) > 0 or length(btrim(name_id)) > 0
  )
);

comment on table public.food_entries is
  'Satu entri diary makanan. Menyimpan salinan nama dan nilai gizi per 100 g serta per porsi agar riwayat tetap terbaca setelah katalog berubah.';

create index food_entries_user_date_idx
  on public.food_entries (user_id, local_date, meal_slot, created_at);

create index food_entries_food_idx
  on public.food_entries (food_id)
  where food_id is not null;

create trigger nutrition_targets_touch_updated_at
  before update on public.nutrition_targets
  for each row execute function public.touch_updated_at();

create trigger nutrition_preferences_touch_updated_at
  before update on public.nutrition_preferences
  for each row execute function public.touch_updated_at();

create trigger food_entries_touch_updated_at
  before update on public.food_entries
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: klien hanya membaca; penulisan lewat RPC di bawah.
-- ---------------------------------------------------------------------------

alter table public.nutrition_targets enable row level security;
alter table public.nutrition_preferences enable row level security;
alter table public.food_entries enable row level security;

create policy "nutrition_targets_select_own"
  on public.nutrition_targets for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "nutrition_preferences_select_own"
  on public.nutrition_preferences for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "food_entries_select_own"
  on public.food_entries for select
  to authenticated
  using (user_id = (select auth.uid()));

grant select on public.nutrition_targets to authenticated;
grant select on public.nutrition_preferences to authenticated;
grant select on public.food_entries to authenticated;

revoke insert, update, delete on public.nutrition_targets from anon, authenticated;
revoke insert, update, delete on public.nutrition_preferences from anon, authenticated;
revoke insert, update, delete on public.food_entries from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Hitung ulang target dari profil dan berat terakhir.
-- Dipanggil trigger berat/profil dan backfill migrasi; tidak diekspos ke klien.
-- ---------------------------------------------------------------------------

create function public.recalculate_nutrition_target(
  p_user_id uuid,
  p_local_date date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gender text;
  v_birth_date date;
  v_height_cm numeric;
  v_activity_level text;
  v_goal text;
  v_health_flags boolean;
  v_weight_kg numeric;
  v_on date := coalesce(p_local_date, current_date);
  v_age integer;
  v_bmi numeric;
  v_protein_reference_kg numeric;
  v_bmr numeric;
  v_factor numeric;
  v_tdee numeric;
  v_goal_calories numeric;
  v_calories integer;
  v_protein integer;
  v_fat integer;
  v_carbs integer;
  v_protein_per_kg numeric;
begin
  if p_user_id is null then
    return;
  end if;

  select
    p.gender,
    p.birth_date,
    p.height_cm,
    p.activity_level,
    p.goal,
    coalesce(p.health_flags, true)
  into
    v_gender,
    v_birth_date,
    v_height_cm,
    v_activity_level,
    v_goal,
    v_health_flags
  from public.profiles p
  where p.id = p_user_id;

  if not found then
    return;
  end if;

  select bw.weight_kg
  into v_weight_kg
  from public.body_weights bw
  where bw.user_id = p_user_id
  order by bw.measured_at desc, bw.created_at desc
  limit 1;

  if v_health_flags
    or v_gender is null
    or v_birth_date is null
    or v_height_cm is null
    or v_activity_level is null
    or v_goal is null
    or v_weight_kg is null then
    delete from public.nutrition_targets where user_id = p_user_id;
    return;
  end if;

  v_age := extract(year from age(v_on, v_birth_date))::integer;

  if v_age < 18 or v_age > 120 then
    delete from public.nutrition_targets where user_id = p_user_id;
    return;
  end if;

  v_bmi := round(v_weight_kg / ((v_height_cm / 100) ^ 2), 1);

  if v_bmi >= 30 then
    v_protein_reference_kg := round(25 * ((v_height_cm / 100) ^ 2), 2);
  else
    v_protein_reference_kg := v_weight_kg;
  end if;

  v_bmr := case v_gender
    when 'male' then 10 * v_weight_kg + 6.25 * v_height_cm - 5 * v_age + 5
    when 'female' then 10 * v_weight_kg + 6.25 * v_height_cm - 5 * v_age - 161
    else 10 * v_weight_kg + 6.25 * v_height_cm - 5 * v_age - 78
  end;

  v_factor := case v_activity_level
    when 'sedentary' then 1.2
    when 'light' then 1.375
    when 'moderate' then 1.55
    when 'active' then 1.725
    else 1.9
  end;

  v_tdee := v_bmr * v_factor;
  v_goal_calories := v_tdee * case v_goal
    when 'cutting' then 0.85
    when 'bulking' then 1.1
    else 1
  end;

  v_calories := round(greatest(v_goal_calories, v_bmr))::integer;

  v_protein_per_kg := case v_goal
    when 'cutting' then 2.0
    else 1.8
  end;
  v_protein := round(v_protein_reference_kg * v_protein_per_kg)::integer;
  v_fat := round(v_calories * 0.25 / 9)::integer;
  v_carbs := round((v_calories - v_protein * 4 - v_fat * 9) / 4.0)::integer;

  if v_carbs < 0 then
    v_carbs := 0;
  end if;

  insert into public.nutrition_targets (
    user_id,
    goal,
    activity_level,
    weight_kg,
    height_cm,
    age_years,
    bmi,
    protein_reference_kg,
    bmr_kcal,
    tdee_kcal,
    calories_kcal,
    protein_g,
    fat_g,
    carbs_g,
    clamped_to_bmr,
    computed_on
  )
  values (
    p_user_id,
    v_goal,
    v_activity_level,
    v_weight_kg,
    v_height_cm,
    v_age,
    v_bmi,
    v_protein_reference_kg,
    round(v_bmr)::integer,
    round(v_tdee)::integer,
    v_calories,
    v_protein,
    v_fat,
    v_carbs,
    v_goal_calories < v_bmr,
    v_on
  )
  on conflict (user_id) do update
    set
      goal = excluded.goal,
      activity_level = excluded.activity_level,
      weight_kg = excluded.weight_kg,
      height_cm = excluded.height_cm,
      age_years = excluded.age_years,
      bmi = excluded.bmi,
      protein_reference_kg = excluded.protein_reference_kg,
      bmr_kcal = excluded.bmr_kcal,
      tdee_kcal = excluded.tdee_kcal,
      calories_kcal = excluded.calories_kcal,
      protein_g = excluded.protein_g,
      fat_g = excluded.fat_g,
      carbs_g = excluded.carbs_g,
      clamped_to_bmr = excluded.clamped_to_bmr,
      computed_on = excluded.computed_on;
end;
$$;

comment on function public.recalculate_nutrition_target(uuid, date) is
  'Menghitung BMR Mifflin-St Jeor, TDEE, kalori tujuan, dan makro. Tidak membuat target untuk health_flags aktif atau usia di bawah 18.';

revoke all on function public.recalculate_nutrition_target(uuid, date) from public, anon, authenticated;

create function public.refresh_nutrition_target_on_weight()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_local_date date;
begin
  if tg_op = 'DELETE' then
    v_user_id := old.user_id;
    v_local_date := old.local_date;
  else
    v_user_id := new.user_id;
    v_local_date := new.local_date;
  end if;

  perform public.recalculate_nutrition_target(v_user_id, v_local_date);
  return null;
end;
$$;

comment on function public.refresh_nutrition_target_on_weight() is
  'Menghitung ulang target nutrisi setiap berat badan ditambah, diubah, atau dihapus.';

revoke all on function public.refresh_nutrition_target_on_weight() from public, anon, authenticated;

create trigger body_weights_refresh_nutrition_target
  after insert or update or delete on public.body_weights
  for each row execute function public.refresh_nutrition_target_on_weight();

create function public.refresh_nutrition_target_on_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recalculate_nutrition_target(new.id, current_date);
  return null;
end;
$$;

comment on function public.refresh_nutrition_target_on_profile() is
  'Menghitung ulang target saat gender, usia, tinggi, aktivitas, tujuan, atau health_flags berubah.';

revoke all on function public.refresh_nutrition_target_on_profile() from public, anon, authenticated;

create trigger profiles_refresh_nutrition_target
  after update of gender, birth_date, height_cm, activity_level, goal, health_flags
  on public.profiles
  for each row execute function public.refresh_nutrition_target_on_profile();

-- Backfill pengguna yang sudah punya profil dan berat sebelum migrasi ini.
do $$
declare
  v_profile record;
begin
  for v_profile in select id from public.profiles loop
    perform public.recalculate_nutrition_target(v_profile.id, current_date);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Preferensi sembunyikan kalori.
-- ---------------------------------------------------------------------------

create function public.set_hide_calories(p_hide boolean)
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

  insert into public.nutrition_preferences (user_id, hide_calories)
  values (v_uid, coalesce(p_hide, false))
  on conflict (user_id) do update
    set hide_calories = excluded.hide_calories;
end;
$$;

comment on function public.set_hide_calories(boolean) is
  'Menyimpan pilihan pengguna untuk menyembunyikan angka kalori di diary.';

revoke all on function public.set_hide_calories(boolean) from public, anon;
grant execute on function public.set_hide_calories(boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Ringkasan hari dan event food_day.updated.
-- ---------------------------------------------------------------------------

create function public.refresh_food_day(
  p_user_id uuid,
  p_local_date date,
  p_recorded_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry_count integer;
  v_meal_slots integer;
  v_protein numeric;
  v_protein_target integer;
  v_protein_target_met boolean;
begin
  if p_user_id is null or p_local_date is null or p_recorded_at is null then
    raise exception using message = 'food_day_arguments_required';
  end if;

  select
    count(*)::integer,
    count(distinct meal_slot)::integer,
    coalesce(sum(protein_g), 0)
  into
    v_entry_count,
    v_meal_slots,
    v_protein
  from public.food_entries
  where user_id = p_user_id
    and local_date = p_local_date;

  select protein_g
  into v_protein_target
  from public.nutrition_targets
  where user_id = p_user_id;

  v_protein_target_met := v_protein_target is not null
    and v_protein >= v_protein_target;

  insert into public.activity_events (
    user_id, type, source_id, local_date, recorded_at, payload
  )
  values (
    p_user_id,
    'food_day.updated',
    p_local_date::text,
    p_local_date,
    p_recorded_at,
    jsonb_build_object(
      'entry_count', v_entry_count,
      'meal_slots', v_meal_slots,
      'protein_target_met', v_protein_target_met
    )
  );
end;
$$;

comment on function public.refresh_food_day(uuid, date, timestamptz) is
  'Menghitung ulang ringkasan diary satu hari dan menulis event food_day.updated untuk Dev B.';

revoke all on function public.refresh_food_day(uuid, date, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Simpan entri makanan.
-- p_food_id null hanya boleh untuk mengedit entri lama yang makanannya sudah
-- dihapus; nilai per 100 g diambil dari salinan entri.
-- ---------------------------------------------------------------------------

create function public.save_food_entry(
  p_entry_id uuid,
  p_food_id uuid,
  p_meal_slot text,
  p_quantity_g numeric,
  p_serving_label_en text,
  p_serving_label_id text,
  p_local_date date,
  p_recorded_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_existing public.food_entries%rowtype;
  v_food public.foods%rowtype;
  v_source text;
  v_name_en text;
  v_name_id text;
  v_food_id uuid;
  v_kcal_per_100g numeric;
  v_protein_per_100g numeric;
  v_carbs_per_100g numeric;
  v_fat_per_100g numeric;
  v_fiber_per_100g numeric;
  v_kcal numeric;
  v_protein_g numeric;
  v_carbs_g numeric;
  v_fat_g numeric;
  v_fiber_g numeric;
  v_entry_id uuid;
  v_new_date date;
  v_old_date date;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  if p_meal_slot is null
    or p_meal_slot not in ('breakfast', 'lunch', 'dinner', 'snack') then
    raise exception using message = 'invalid_meal_slot';
  end if;

  if p_quantity_g is null or p_quantity_g < 0.1 or p_quantity_g > 5000 then
    raise exception using message = 'invalid_quantity';
  end if;

  if p_local_date is null then
    raise exception using message = 'local_date_required';
  end if;

  if p_recorded_at is null then
    raise exception using message = 'recorded_at_required';
  end if;

  if p_entry_id is not null then
    select *
    into v_existing
    from public.food_entries
    where id = p_entry_id
      and user_id = v_uid;

    if found then
      v_old_date := v_existing.local_date;
    end if;
  end if;

  if p_food_id is not null then
    select *
    into v_food
    from public.foods f
    where f.id = p_food_id
      and (f.source <> 'custom' or f.created_by = v_uid);

    if not found then
      raise exception using message = 'food_not_found';
    end if;

    v_source := v_food.source;
    v_name_en := v_food.name_en;
    v_name_id := v_food.name_id;
    v_food_id := v_food.id;
    v_kcal_per_100g := v_food.kcal;
    v_protein_per_100g := v_food.protein_g;
    v_carbs_per_100g := v_food.carbs_g;
    v_fat_per_100g := v_food.fat_g;
    v_fiber_per_100g := v_food.fiber_g;
  else
    if p_entry_id is null then
      raise exception using message = 'food_required';
    end if;

    v_source := v_existing.source;
    v_name_en := v_existing.name_en;
    v_name_id := v_existing.name_id;
    v_food_id := v_existing.food_id;
    v_kcal_per_100g := v_existing.kcal_per_100g;
    v_protein_per_100g := v_existing.protein_per_100g;
    v_carbs_per_100g := v_existing.carbs_per_100g;
    v_fat_per_100g := v_existing.fat_per_100g;
    v_fiber_per_100g := v_existing.fiber_per_100g;
  end if;

  v_kcal := round(v_kcal_per_100g * p_quantity_g / 100, 2);
  v_protein_g := round(v_protein_per_100g * p_quantity_g / 100, 2);
  v_carbs_g := round(v_carbs_per_100g * p_quantity_g / 100, 2);
  v_fat_g := round(v_fat_per_100g * p_quantity_g / 100, 2);
  v_fiber_g := round(v_fiber_per_100g * p_quantity_g / 100, 2);

  insert into public.food_entries (
    id,
    user_id,
    food_id,
    source,
    meal_slot,
    name_en,
    name_id,
    quantity_g,
    serving_label_en,
    serving_label_id,
    kcal_per_100g,
    protein_per_100g,
    carbs_per_100g,
    fat_per_100g,
    fiber_per_100g,
    kcal,
    protein_g,
    carbs_g,
    fat_g,
    fiber_g,
    local_date,
    recorded_at
  )
  values (
    coalesce(p_entry_id, gen_random_uuid()),
    v_uid,
    v_food_id,
    v_source,
    p_meal_slot,
    v_name_en,
    v_name_id,
    p_quantity_g,
    nullif(btrim(coalesce(p_serving_label_en, '')), ''),
    nullif(btrim(coalesce(p_serving_label_id, '')), ''),
    v_kcal_per_100g,
    v_protein_per_100g,
    v_carbs_per_100g,
    v_fat_per_100g,
    v_fiber_per_100g,
    v_kcal,
    v_protein_g,
    v_carbs_g,
    v_fat_g,
    v_fiber_g,
    p_local_date,
    p_recorded_at
  )
  on conflict (id) do update
    set
      food_id = excluded.food_id,
      source = excluded.source,
      meal_slot = excluded.meal_slot,
      name_en = excluded.name_en,
      name_id = excluded.name_id,
      quantity_g = excluded.quantity_g,
      serving_label_en = excluded.serving_label_en,
      serving_label_id = excluded.serving_label_id,
      kcal_per_100g = excluded.kcal_per_100g,
      protein_per_100g = excluded.protein_per_100g,
      carbs_per_100g = excluded.carbs_per_100g,
      fat_per_100g = excluded.fat_per_100g,
      fiber_per_100g = excluded.fiber_per_100g,
      kcal = excluded.kcal,
      protein_g = excluded.protein_g,
      carbs_g = excluded.carbs_g,
      fat_g = excluded.fat_g,
      fiber_g = excluded.fiber_g,
      local_date = excluded.local_date,
      recorded_at = excluded.recorded_at
    where public.food_entries.user_id = v_uid
  returning id, local_date into v_entry_id, v_new_date;

  if v_entry_id is null then
    raise exception using message = 'food_entry_not_found';
  end if;

  perform public.refresh_food_day(v_uid, v_new_date, p_recorded_at);

  if v_old_date is not null and v_old_date <> v_new_date then
    perform public.refresh_food_day(v_uid, v_old_date, p_recorded_at);
  end if;

  return v_entry_id;
end;
$$;

comment on function public.save_food_entry(
  uuid, uuid, text, numeric, text, text, date, timestamptz
) is
  'Menyimpan atau mengubah entri diary dan menulis food_day.updated untuk hari yang berubah.';

revoke all on function public.save_food_entry(
  uuid, uuid, text, numeric, text, text, date, timestamptz
) from public, anon;
grant execute on function public.save_food_entry(
  uuid, uuid, text, numeric, text, text, date, timestamptz
) to authenticated;

-- ---------------------------------------------------------------------------
-- Hapus entri makanan.
-- ---------------------------------------------------------------------------

create function public.delete_food_entry(
  p_entry_id uuid,
  p_recorded_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_local_date date;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  if p_entry_id is null then
    raise exception using message = 'entry_required';
  end if;

  if p_recorded_at is null then
    raise exception using message = 'recorded_at_required';
  end if;

  delete from public.food_entries
  where id = p_entry_id
    and user_id = v_uid
  returning local_date into v_local_date;

  if v_local_date is null then
    raise exception using message = 'food_entry_not_found';
  end if;

  perform public.refresh_food_day(v_uid, v_local_date, p_recorded_at);
end;
$$;

comment on function public.delete_food_entry(uuid, timestamptz) is
  'Menghapus entri diary milik pengguna dan menulis food_day.updated terbaru.';

revoke all on function public.delete_food_entry(uuid, timestamptz) from public, anon;
grant execute on function public.delete_food_entry(uuid, timestamptz) to authenticated;
