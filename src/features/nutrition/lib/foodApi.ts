import { supabase } from '@/shared/supabase/client';
import type { CustomFoodInput, FoodSource, SavedFood } from '../types';
import { parseFoodSource } from './food';

type SearchFoodRow = {
  id: string;
  source: string;
  source_ref: string | null;
  name_en: string;
  name_id: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  serving_grams: number | null;
  serving_label_en: string | null;
  serving_label_id: string | null;
  created_by: string | null;
};

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string') return new Error(error);
  return new Error('network_error');
}

function optionalNumber(value: number | null): number | null {
  return value === null ? null : Number(value);
}

function optionalText(value: string | null): string | null {
  return value === null || value.trim() === '' ? null : value;
}

export function mapFood(row: SearchFoodRow): SavedFood | null {
  const source = parseFoodSource(row.source);
  if (!source) return null;

  return {
    id: row.id,
    source,
    sourceRef: row.source_ref,
    nameEn: row.name_en ?? '',
    nameId: row.name_id ?? '',
    kcal: Number(row.kcal),
    proteinG: Number(row.protein_g),
    carbsG: Number(row.carbs_g),
    fatG: Number(row.fat_g),
    fiberG: Number(row.fiber_g),
    servingGrams: optionalNumber(row.serving_grams),
    servingLabelEn: optionalText(row.serving_label_en),
    servingLabelId: optionalText(row.serving_label_id),
    isCustom: source === 'custom',
  };
}

export async function searchFoods(
  query: string,
  limit = 50,
  source: FoodSource | null = null,
): Promise<{ foods: SavedFood[]; error: Error | null }> {
  if (!supabase) return { foods: [], error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('search_foods_filtered', {
      p_query: query,
      p_limit: limit,
      p_source: source ?? undefined,
    });

    if (error) return { foods: [], error: new Error(error.message) };

    const foods: SavedFood[] = [];
    for (const row of (data ?? []) as SearchFoodRow[]) {
      const mapped = mapFood(row);
      if (mapped) foods.push(mapped);
    }

    return { foods, error: null };
  } catch (error) {
    return { foods: [], error: toError(error) };
  }
}

export async function createCustomFood(
  input: CustomFoodInput,
): Promise<{ id: string | null; error: Error | null }> {
  if (!supabase) return { id: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('create_custom_food', {
      p_name_en: input.nameEn,
      p_name_id: input.nameId,
      p_kcal: input.kcal,
      p_protein_g: input.proteinG,
      p_carbs_g: input.carbsG,
      p_fat_g: input.fatG,
      p_fiber_g: input.fiberG,
      // Kolom boleh null; tipe RPC hasil generate tidak menandai argumen nullable.
      p_serving_grams: input.servingGrams as unknown as number,
      p_serving_label_en: input.servingLabelEn as unknown as string,
      p_serving_label_id: input.servingLabelId as unknown as string,
    });

    return { id: data ?? null, error: error ? new Error(error.message) : null };
  } catch (error) {
    return { id: null, error: toError(error) };
  }
}

export async function deleteCustomFood(id: string): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('not_configured') };

  try {
    const { error } = await supabase.rpc('delete_custom_food', { p_food_id: id });
    return { error: error ? new Error(error.message) : null };
  } catch (error) {
    return { error: toError(error) };
  }
}
