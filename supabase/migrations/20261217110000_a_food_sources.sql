-- Perluas sumber katalog makanan dengan Open Food Facts dan FatSecret Platform API.
-- Katalog tetap publik dan hanya bisa ditulis lewat migrasi; makanan sendiri memakai source custom.

alter table public.foods drop constraint if exists foods_source_check;
alter table public.foods
  add constraint foods_source_check
  check (source in ('usda', 'recipe', 'openfoodfacts', 'fatsecret', 'custom'));

alter table public.food_entries drop constraint if exists food_entries_source_check;
alter table public.food_entries
  add constraint food_entries_source_check
  check (source in ('usda', 'recipe', 'openfoodfacts', 'fatsecret', 'custom'));

comment on table public.foods is
  'Katalog makanan per 100 g. Baris usda/recipe/openfoodfacts/fatsecret publik, baris custom hanya milik pembuatnya.';
comment on column public.foods.source_ref is
  'ID FDC untuk USDA, slug resep untuk recipe, barcode untuk openfoodfacts, food_id untuk fatsecret; null untuk makanan sendiri.';

-- Pencarian dengan filter sumber di server supaya filter UI tetap akurat saat katalog besar.
create function public.search_foods_filtered(
  p_query text default '',
  p_limit integer default 20,
  p_source text default null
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
    select lower(btrim(coalesce(p_query, ''))) as term,
           nullif(btrim(coalesce(p_source, '')), '') as source_filter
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
    and (q.source_filter is null or f.source = q.source_filter)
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
  limit least(greatest(coalesce(p_limit, 20), 1), 200)
$$;

comment on function public.search_foods_filtered(text, integer, text) is
  'Mencari makanan katalog dan makanan sendiri pada nama Inggris, Indonesia, atau source_ref, opsional difilter sumber.';

revoke all on function public.search_foods_filtered(text, integer, text) from public, anon;
grant execute on function public.search_foods_filtered(text, integer, text) to authenticated;

-- Pertahankan RPC lama untuk klien yang belum mengirim filter sumber.
create or replace function public.search_foods(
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
  select *
  from public.search_foods_filtered(
    p_query,
    least(greatest(coalesce(p_limit, 20), 1), 50),
    null
  )
$$;
