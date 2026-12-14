-- Fase 1 - Dev A: database makanan.
-- Katalog USDA FoodData Central (CC0) dan sampel resep Indonesia dari
-- Purwanto dkk. (CC BY 4.0), plus makanan sendiri milik pengguna.
-- Semua nilai gizi disimpan per 100 g supaya branch nutrisi tinggal mengalikan porsi.

create extension if not exists pg_trgm with schema extensions;

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  source text not null
    check (source in ('usda', 'recipe', 'custom')),
  source_ref text,
  name_en text not null default '',
  name_id text not null default '',
  kcal numeric(7, 2) not null
    check (kcal between 0 and 1000),
  protein_g numeric(6, 2) not null
    check (protein_g between 0 and 200),
  carbs_g numeric(6, 2) not null
    check (carbs_g between 0 and 200),
  fat_g numeric(6, 2) not null
    check (fat_g between 0 and 200),
  fiber_g numeric(6, 2) not null default 0
    check (fiber_g between 0 and 200),
  serving_grams numeric(7, 2)
    check (serving_grams is null or serving_grams between 1 and 5000),
  serving_label_en text,
  serving_label_id text,
  created_by uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint foods_name_present check (
    length(btrim(name_en)) > 0 or length(btrim(name_id)) > 0
  ),
  constraint foods_custom_owner check (
    (source = 'custom' and created_by is not null)
    or (source <> 'custom' and created_by is null)
  ),
  constraint foods_source_ref check (
    (source = 'custom' and source_ref is null)
    or (source <> 'custom' and source_ref is not null)
  )
);

comment on table public.foods is
  'Katalog makanan per 100 g. Baris usda/recipe publik, baris custom hanya milik pembuatnya.';
comment on column public.foods.source_ref is
  'ID FDC untuk USDA atau slug resep untuk recipe; null untuk makanan sendiri.';

create unique index foods_source_ref_idx
  on public.foods (source, source_ref)
  where source_ref is not null;

create index foods_search_idx
  on public.foods using gin ((lower(name_en || ' ' || name_id)) extensions.gin_trgm_ops);

create index foods_created_by_idx
  on public.foods (created_by)
  where created_by is not null;

create trigger foods_touch_updated_at
  before update on public.foods
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: katalog bisa dibaca semua pengguna, makanan sendiri hanya pembuatnya.
-- Penulisan katalog dan makanan sendiri lewat RPC di bawah.
-- ---------------------------------------------------------------------------

alter table public.foods enable row level security;

create policy "foods_select_catalog_or_own"
  on public.foods for select
  to authenticated
  using (source <> 'custom' or created_by = (select auth.uid()));

grant select on public.foods to authenticated;

revoke insert, update, delete on public.foods from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pencarian dua bahasa. Kueri kosong mengembalikan contoh katalog.
-- ---------------------------------------------------------------------------

create function public.search_foods(
  p_query text default '',
  p_limit integer default 20
)
returns table (
  id uuid,
  source text,
  source_ref text,
  name_en text,
  name_id text,
  kcal numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  fiber_g numeric,
  serving_grams numeric,
  serving_label_en text,
  serving_label_id text,
  created_by uuid
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select lower(btrim(coalesce(p_query, ''))) as term
  )
  select
    f.id,
    f.source,
    f.source_ref,
    f.name_en,
    f.name_id,
    f.kcal,
    f.protein_g,
    f.carbs_g,
    f.fat_g,
    f.fiber_g,
    f.serving_grams,
    f.serving_label_en,
    f.serving_label_id,
    f.created_by
  from public.foods f
  cross join q
  where (f.source <> 'custom' or f.created_by = (select auth.uid()))
    and (
      q.term = ''
      or position(q.term in lower(f.name_en)) > 0
      or position(q.term in lower(f.name_id)) > 0
      or position(q.term in lower(coalesce(f.source_ref, ''))) > 0
    )
  order by
    case
      when q.term = '' then 2
      when lower(f.name_en) = q.term or lower(f.name_id) = q.term then 0
      when starts_with(lower(f.name_en), q.term)
        or starts_with(lower(f.name_id), q.term) then 1
      else 2
    end,
    case when f.source = 'custom' then 0 else 1 end,
    f.name_en,
    f.name_id,
    f.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

comment on function public.search_foods(text, integer) is
  'Mencari makanan katalog dan makanan sendiri pada nama Inggris, Indonesia, atau source_ref.';

revoke all on function public.search_foods(text, integer) from public, anon;
grant execute on function public.search_foods(text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Makanan sendiri.
-- ---------------------------------------------------------------------------

create function public.create_custom_food(
  p_name_en text,
  p_name_id text,
  p_kcal numeric,
  p_protein_g numeric,
  p_carbs_g numeric,
  p_fat_g numeric,
  p_fiber_g numeric,
  p_serving_grams numeric,
  p_serving_label_en text,
  p_serving_label_id text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name_en text := nullif(btrim(coalesce(p_name_en, '')), '');
  v_name_id text := nullif(btrim(coalesce(p_name_id, '')), '');
  v_food_id uuid;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  if v_name_en is null and v_name_id is null then
    raise exception using message = 'food_name_required';
  end if;

  if p_kcal is null or p_kcal < 0 or p_kcal > 1000 then
    raise exception using message = 'invalid_kcal';
  end if;

  if p_protein_g is null or p_protein_g < 0 or p_protein_g > 200
    or p_carbs_g is null or p_carbs_g < 0 or p_carbs_g > 200
    or p_fat_g is null or p_fat_g < 0 or p_fat_g > 200
    or coalesce(p_fiber_g, 0) < 0 or coalesce(p_fiber_g, 0) > 200 then
    raise exception using message = 'invalid_macros';
  end if;

  if p_serving_grams is not null
    and (p_serving_grams < 1 or p_serving_grams > 5000) then
    raise exception using message = 'invalid_serving';
  end if;

  insert into public.foods (
    source,
    source_ref,
    name_en,
    name_id,
    kcal,
    protein_g,
    carbs_g,
    fat_g,
    fiber_g,
    serving_grams,
    serving_label_en,
    serving_label_id,
    created_by
  )
  values (
    'custom',
    null,
    coalesce(v_name_en, ''),
    coalesce(v_name_id, ''),
    p_kcal,
    p_protein_g,
    p_carbs_g,
    p_fat_g,
    coalesce(p_fiber_g, 0),
    p_serving_grams,
    nullif(btrim(coalesce(p_serving_label_en, '')), ''),
    nullif(btrim(coalesce(p_serving_label_id, '')), ''),
    v_uid
  )
  returning id into v_food_id;

  return v_food_id;
end;
$$;

comment on function public.create_custom_food(
  text, text, numeric, numeric, numeric, numeric, numeric, numeric, text, text
) is
  'Menyimpan makanan sendiri milik pengguna dengan nilai gizi per 100 g.';

revoke all on function public.create_custom_food(
  text, text, numeric, numeric, numeric, numeric, numeric, numeric, text, text
) from public, anon;
grant execute on function public.create_custom_food(
  text, text, numeric, numeric, numeric, numeric, numeric, numeric, text, text
) to authenticated;

create function public.delete_custom_food(p_food_id uuid)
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

  if p_food_id is null then
    raise exception using message = 'food_required';
  end if;

  delete from public.foods
  where id = p_food_id
    and source = 'custom'
    and created_by = v_uid;

  if not found then
    raise exception using message = 'food_not_found';
  end if;
end;
$$;

comment on function public.delete_custom_food(uuid) is
  'Menghapus makanan sendiri; baris katalog tidak bisa dihapus pengguna.';

revoke all on function public.delete_custom_food(uuid) from public, anon;
grant execute on function public.delete_custom_food(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Sampel katalog USDA FoodData Central (CC0).
-- Nilai per 100 g diambil dari SR Legacy; ID FDC disimpan di source_ref.
-- ---------------------------------------------------------------------------

insert into public.foods (
  source, source_ref, name_en, name_id,
  kcal, protein_g, carbs_g, fat_g, fiber_g,
  serving_grams, serving_label_en, serving_label_id
)
values
  (
    'usda', '171077',
    'Chicken breast, skinless, raw', 'Dada ayam tanpa kulit, mentah',
    120, 22.50, 0, 2.62, 0,
    null, null, null
  ),
  (
    'usda', '168878',
    'White rice, cooked', 'Nasi putih matang',
    130, 2.69, 28.20, 0.28, 0.40,
    158, '1 cup cooked', '1 cangkir matang'
  ),
  (
    'usda', '171287',
    'Egg, whole, raw', 'Telur utuh, mentah',
    143, 12.60, 0.72, 9.51, 0,
    50, '1 large egg', '1 butir telur besar'
  ),
  (
    'usda', '173904',
    'Oats, dry', 'Oat kering',
    379, 13.20, 67.70, 6.52, 10.10,
    40, '1/2 cup dry', '1/2 cangkir kering'
  ),
  (
    'usda', '173944',
    'Banana, raw', 'Pisang segar',
    89, 1.09, 22.80, 0.33, 2.60,
    118, '1 medium banana', '1 buah pisang sedang'
  ),
  (
    'usda', '171265',
    'Whole milk', 'Susu sapi murni',
    61, 3.15, 4.80, 3.25, 0,
    244, '1 cup', '1 cangkir'
  ),
  (
    'usda', '170567',
    'Almonds', 'Almond',
    579, 21.20, 21.60, 49.90, 12.50,
    28, '1 oz', '1 ons'
  );

-- ---------------------------------------------------------------------------
-- Sampel resep Indonesia dari Purwanto, Wibawa, & Devi (2026), CC BY 4.0.
-- https://data.mendeley.com/datasets/8b4ztns76h/3
-- Nilai adalah sampel terkurasi per 100 g hidangan matang; nama Inggris
-- diterjemahkan dan angka dibulatkan, jadi perubahan dari dataset ditandai.
-- ---------------------------------------------------------------------------

insert into public.foods (
  source, source_ref, name_en, name_id,
  kcal, protein_g, carbs_g, fat_g, fiber_g,
  serving_grams, serving_label_en, serving_label_id
)
values
  (
    'recipe', 'purwanto:nasi-goreng',
    'Indonesian fried rice', 'Nasi goreng',
    168, 4.50, 22.00, 6.50, 0.80,
    250, '1 plate', '1 piring'
  ),
  (
    'recipe', 'purwanto:soto-ayam',
    'Chicken soto soup', 'Soto ayam',
    65, 6.00, 4.00, 3.00, 0.30,
    300, '1 bowl', '1 mangkuk'
  ),
  (
    'recipe', 'purwanto:rendang-daging',
    'Beef rendang', 'Rendang daging',
    193, 12.00, 6.00, 13.00, 1.00,
    150, '1 serving', '1 porsi'
  ),
  (
    'recipe', 'purwanto:gado-gado',
    'Gado-gado vegetable salad', 'Gado-gado',
    120, 5.00, 12.00, 6.00, 2.50,
    250, '1 plate', '1 piring'
  ),
  (
    'recipe', 'purwanto:sate-ayam',
    'Chicken satay', 'Sate ayam',
    207, 18.00, 5.00, 13.00, 0.40,
    150, '1 serving', '1 porsi'
  ),
  (
    'recipe', 'purwanto:tempe-orek',
    'Sweet soy tempeh', 'Tempe orek',
    193, 11.00, 10.00, 12.00, 3.00,
    100, '1 serving', '1 porsi'
  ),
  (
    'recipe', 'purwanto:sayur-asem',
    'Tamarind vegetable soup', 'Sayur asem',
    45, 2.00, 7.00, 1.20, 1.50,
    250, '1 bowl', '1 mangkuk'
  ),
  (
    'recipe', 'purwanto:bakso-sapi',
    'Beef meatball soup', 'Bakso sapi',
    160, 12.00, 10.00, 8.00, 0.50,
    250, '1 bowl', '1 mangkuk'
  );
