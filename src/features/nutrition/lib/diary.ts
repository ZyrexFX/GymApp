import { parseDecimalInput, roundTo } from '@/shared/lib/number';

import type {
  ActivityLevel,
  DayTotals,
  FoodSource,
  MealSlot,
  NutritionGoal,
  SavedFood,
  SavedFoodEntry,
} from '../types';

export const ENTRY_MIN_QUANTITY_G = 0.1;
export const ENTRY_MAX_QUANTITY_G = 5000;

const MEAL_SLOT_SET: ReadonlySet<string> = new Set<MealSlot>([
  'breakfast',
  'lunch',
  'dinner',
  'snack',
]);

const GOAL_SET: ReadonlySet<string> = new Set<NutritionGoal>(['cutting', 'maintenance', 'bulking']);

const ACTIVITY_SET: ReadonlySet<string> = new Set<ActivityLevel>([
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
]);

export function parseMealSlot(value: unknown): MealSlot | null {
  return typeof value === 'string' && MEAL_SLOT_SET.has(value) ? (value as MealSlot) : null;
}

export function parseNutritionGoal(value: unknown): NutritionGoal | null {
  return typeof value === 'string' && GOAL_SET.has(value) ? (value as NutritionGoal) : null;
}

export function parseActivityLevel(value: unknown): ActivityLevel | null {
  return typeof value === 'string' && ACTIVITY_SET.has(value) ? (value as ActivityLevel) : null;
}

export function emptyDayTotals(): DayTotals {
  return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 };
}

export function sumDayTotals(entries: SavedFoodEntry[]): DayTotals {
  return entries.reduce<DayTotals>(
    (totals, entry) => ({
      kcal: totals.kcal + entry.kcal,
      proteinG: totals.proteinG + entry.proteinG,
      carbsG: totals.carbsG + entry.carbsG,
      fatG: totals.fatG + entry.fatG,
      fiberG: totals.fiberG + entry.fiberG,
    }),
    emptyDayTotals(),
  );
}

export type DayCompletion = {
  entryCount: number;
  mealSlots: number;
  complete: boolean;
};

/**
 * Log dianggap lengkap saat ada minimal 3 entri pada 2 waktu makan.
 * Aturan ini sama dengan event food_day.updated yang dibaca Dev B.
 */
export function dayCompletion(entries: SavedFoodEntry[]): DayCompletion {
  const slots = new Set(entries.map((entry) => entry.mealSlot));
  return {
    entryCount: entries.length,
    mealSlots: slots.size,
    complete: entries.length >= 3 && slots.size >= 2,
  };
}

/** Nilai 0..1 untuk progress bar; target nol atau tidak valid dianggap 0. */
export function macroRatio(value: number, target: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return 0;
  return Math.max(0, Math.min(1, value / target));
}

export type EntryValidationResult =
  { quantityG: number; error: null } | { quantityG: null; error: 'invalid_quantity' };

export function validateEntryQuantity(input: string): EntryValidationResult {
  const quantityG = parseDecimalInput(input);
  if (quantityG === null || quantityG < ENTRY_MIN_QUANTITY_G || quantityG > ENTRY_MAX_QUANTITY_G) {
    return { quantityG: null, error: 'invalid_quantity' };
  }
  return { quantityG, error: null };
}

export type EntryPreview = {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
};

/** Hitung nilai porsi di klien untuk pratinjau dialog; server tetap menghitung ulang. */
export function previewEntry(
  food: Pick<SavedFood, 'kcal' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG'>,
  quantityG: number,
): EntryPreview {
  const factor = quantityG / 100;
  return {
    kcal: roundTo(food.kcal * factor, 2),
    proteinG: roundTo(food.proteinG * factor, 2),
    carbsG: roundTo(food.carbsG * factor, 2),
    fatG: roundTo(food.fatG * factor, 2),
    fiberG: roundTo(food.fiberG * factor, 2),
  };
}

/** Snapshot entri dipakai sebagai makanan awal saat mengedit porsi. */
export function entryAsFood(entry: SavedFoodEntry): SavedFood {
  return {
    id: entry.foodId ?? entry.id,
    source: entry.source,
    sourceRef: null,
    nameEn: entry.nameEn,
    nameId: entry.nameId,
    kcal: entry.kcalPer100g,
    proteinG: entry.proteinPer100g,
    carbsG: entry.carbsPer100g,
    fatG: entry.fatPer100g,
    fiberG: entry.fiberPer100g,
    servingGrams: null,
    servingLabelEn: entry.servingLabelEn,
    servingLabelId: entry.servingLabelId,
    isCustom: entry.source === 'custom',
  };
}

export function isKnownSource(value: unknown): value is FoodSource {
  return (
    value === 'usda' ||
    value === 'recipe' ||
    value === 'openfoodfacts' ||
    value === 'fatsecret' ||
    value === 'custom'
  );
}

/**
 * Geser tanggal lokal YYYY-MM-DD tanpa terpengaruh zona waktu perangkat.
 * Tengah hari UTC dipakai supaya peralihan DST tidak mengubah tanggal.
 */
export function shiftLocalDate(localDate: string, days: number): string {
  const base = new Date(`${localDate}T12:00:00.000Z`);
  if (Number.isNaN(base.getTime())) return localDate;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function dateFromLocalDate(localDate: string): Date {
  return new Date(`${localDate}T12:00:00.000Z`);
}
