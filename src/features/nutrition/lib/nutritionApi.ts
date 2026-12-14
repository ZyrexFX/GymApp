import { supabase } from '@/shared/supabase/client';
import type {
  FoodEntryInput,
  FoodEntryRow,
  NutritionTargetRow,
  SavedFoodEntry,
  SavedNutritionTarget,
} from '../types';
import { isKnownSource, parseActivityLevel, parseMealSlot, parseNutritionGoal } from './diary';

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string') return new Error(error);
  return new Error('network_error');
}

function optionalText(value: string | null): string | null {
  return value === null || value.trim() === '' ? null : value;
}

export function mapNutritionTarget(row: NutritionTargetRow): SavedNutritionTarget | null {
  const goal = parseNutritionGoal(row.goal);
  const activityLevel = parseActivityLevel(row.activity_level);
  if (!goal || !activityLevel) return null;

  return {
    goal,
    activityLevel,
    weightKg: Number(row.weight_kg),
    heightCm: Number(row.height_cm),
    ageYears: row.age_years,
    bmi: Number(row.bmi),
    proteinReferenceKg: Number(row.protein_reference_kg),
    bmrKcal: row.bmr_kcal,
    tdeeKcal: row.tdee_kcal,
    caloriesKcal: row.calories_kcal,
    proteinG: row.protein_g,
    fatG: row.fat_g,
    carbsG: row.carbs_g,
    clampedToBmr: row.clamped_to_bmr,
    computedOn: row.computed_on,
  };
}

export function mapFoodEntry(row: FoodEntryRow): SavedFoodEntry | null {
  const mealSlot = parseMealSlot(row.meal_slot);
  if (!isKnownSource(row.source) || !mealSlot) return null;
  const source = row.source;

  return {
    id: row.id,
    foodId: row.food_id,
    source,
    mealSlot,
    nameEn: row.name_en ?? '',
    nameId: row.name_id ?? '',
    quantityG: Number(row.quantity_g),
    servingLabelEn: optionalText(row.serving_label_en),
    servingLabelId: optionalText(row.serving_label_id),
    kcalPer100g: Number(row.kcal_per_100g),
    proteinPer100g: Number(row.protein_per_100g),
    carbsPer100g: Number(row.carbs_per_100g),
    fatPer100g: Number(row.fat_per_100g),
    fiberPer100g: Number(row.fiber_per_100g),
    kcal: Number(row.kcal),
    proteinG: Number(row.protein_g),
    carbsG: Number(row.carbs_g),
    fatG: Number(row.fat_g),
    fiberG: Number(row.fiber_g),
    localDate: row.local_date,
    recordedAt: row.recorded_at,
  };
}

export async function loadNutritionTarget(): Promise<{
  target: SavedNutritionTarget | null;
  error: Error | null;
}> {
  if (!supabase) return { target: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.from('nutrition_targets').select('*').maybeSingle();

    if (error) return { target: null, error: new Error(error.message) };
    return { target: data ? mapNutritionTarget(data) : null, error: null };
  } catch (error) {
    return { target: null, error: toError(error) };
  }
}

export async function loadHideCalories(): Promise<boolean> {
  if (!supabase) return false;

  try {
    const { data } = await supabase
      .from('nutrition_preferences')
      .select('hide_calories')
      .maybeSingle();

    return Boolean(data?.hide_calories);
  } catch {
    return false;
  }
}

export async function saveHideCalories(hide: boolean): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('not_configured') };

  try {
    const { error } = await supabase.rpc('set_hide_calories', { p_hide: hide });
    return { error: error ? new Error(error.message) : null };
  } catch (error) {
    return { error: toError(error) };
  }
}

export async function listFoodEntries(
  localDate: string,
): Promise<{ entries: SavedFoodEntry[]; error: Error | null }> {
  if (!supabase) return { entries: [], error: new Error('not_configured') };

  try {
    const { data, error } = await supabase
      .from('food_entries')
      .select('*')
      .eq('local_date', localDate)
      .order('created_at', { ascending: true });

    if (error) return { entries: [], error: new Error(error.message) };

    const entries: SavedFoodEntry[] = [];
    for (const row of data ?? []) {
      const mapped = mapFoodEntry(row);
      if (mapped) entries.push(mapped);
    }

    return { entries, error: null };
  } catch (error) {
    return { entries: [], error: toError(error) };
  }
}

export async function saveFoodEntry(
  input: FoodEntryInput,
): Promise<{ id: string | null; error: Error | null }> {
  if (!supabase) return { id: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('save_food_entry', {
      p_entry_id: input.entryId as unknown as string,
      p_food_id: input.foodId as unknown as string,
      p_meal_slot: input.mealSlot,
      p_quantity_g: input.quantityG,
      p_serving_label_en: input.servingLabelEn as unknown as string,
      p_serving_label_id: input.servingLabelId as unknown as string,
      p_local_date: input.localDate,
      p_recorded_at: input.recordedAt,
    });

    return { id: data ?? null, error: error ? new Error(error.message) : null };
  } catch (error) {
    return { id: null, error: toError(error) };
  }
}

export async function deleteFoodEntry(
  entryId: string,
  recordedAt: string,
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('not_configured') };

  try {
    const { error } = await supabase.rpc('delete_food_entry', {
      p_entry_id: entryId,
      p_recorded_at: recordedAt,
    });
    return { error: error ? new Error(error.message) : null };
  } catch (error) {
    return { error: toError(error) };
  }
}
