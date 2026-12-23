import { parseDecimalInput } from '@/shared/lib/number';
import type { Locale } from '@/shared/i18n/types';
import { FOOD_SOURCES } from '../types';
import type { CustomFoodInput, FoodFilter, FoodSource, SavedFood } from '../types';

export const FOOD_MAX_KCAL = 1000;
export const FOOD_MAX_MACRO_G = 200;
export const FOOD_MIN_SERVING_G = 1;
export const FOOD_MAX_SERVING_G = 5000;

const FOOD_SOURCE_SET: ReadonlySet<string> = new Set<FoodSource>(FOOD_SOURCES);

export function parseFoodSource(value: unknown): FoodSource | null {
  return typeof value === 'string' && FOOD_SOURCE_SET.has(value) ? (value as FoodSource) : null;
}

/** Nama utama mengikuti bahasa aktif; kalau kosong pakai bahasa lain. */
export function bilingualName(value: { nameEn: string; nameId: string }, locale: Locale): string {
  const primary = locale === 'id' ? value.nameId : value.nameEn;
  const fallback = locale === 'id' ? value.nameEn : value.nameId;
  return primary.trim() || fallback.trim() || (locale === 'id' ? 'Makanan' : 'Food');
}

export function foodName(food: SavedFood, locale: Locale): string {
  return bilingualName(food, locale);
}

/** Nama bahasa lain, ditampilkan kecil sebagai pembanding. */
export function bilingualAlternateName(
  value: { nameEn: string; nameId: string },
  locale: Locale,
): string | null {
  const alternate = locale === 'id' ? value.nameEn : value.nameId;
  const trimmed = alternate.trim();
  if (!trimmed) return null;

  const primary = bilingualName(value, locale);
  return trimmed.toLowerCase() === primary.toLowerCase() ? null : trimmed;
}

export function foodAlternateName(food: SavedFood, locale: Locale): string | null {
  return bilingualAlternateName(food, locale);
}

export function foodMatchesFilter(food: SavedFood, filter: FoodFilter): boolean {
  return filter === 'all' || food.source === filter;
}

/** Energi untuk satu porsi rumah tangga, bila porsinya tersedia. */
export function servingKcal(food: SavedFood): number | null {
  if (food.servingGrams === null) return null;
  return Math.round((food.kcal * food.servingGrams) / 100);
}

export type CustomFoodFormValues = {
  nameEn: string;
  nameId: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  servingGrams: string;
  servingLabelEn: string;
  servingLabelId: string;
};

export type CustomFoodField = 'name' | 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'serving';

export type CustomFoodValidationResult =
  { values: CustomFoodInput; error: null } | { values: null; error: CustomFoodField };

function parseBounded(value: string, max: number): number | null {
  const parsed = parseDecimalInput(value);
  if (parsed === null || parsed > max) return null;
  return parsed;
}

function parseOptionalLabel(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function validateCustomFoodForm(form: CustomFoodFormValues): CustomFoodValidationResult {
  const nameEn = form.nameEn.trim();
  const nameId = form.nameId.trim();
  if (!nameEn && !nameId) return { values: null, error: 'name' };

  const kcal = parseBounded(form.kcal, FOOD_MAX_KCAL);
  if (kcal === null) return { values: null, error: 'kcal' };

  const proteinG = parseBounded(form.protein, FOOD_MAX_MACRO_G);
  if (proteinG === null) return { values: null, error: 'protein' };

  const carbsG = parseBounded(form.carbs, FOOD_MAX_MACRO_G);
  if (carbsG === null) return { values: null, error: 'carbs' };

  const fatG = parseBounded(form.fat, FOOD_MAX_MACRO_G);
  if (fatG === null) return { values: null, error: 'fat' };

  const fiberG = form.fiber.trim() ? parseBounded(form.fiber, FOOD_MAX_MACRO_G) : 0;
  if (fiberG === null) return { values: null, error: 'fiber' };

  let servingGrams: number | null = null;
  if (form.servingGrams.trim()) {
    servingGrams = parseDecimalInput(form.servingGrams);
    if (
      servingGrams === null ||
      servingGrams < FOOD_MIN_SERVING_G ||
      servingGrams > FOOD_MAX_SERVING_G
    ) {
      return { values: null, error: 'serving' };
    }
  }

  return {
    values: {
      nameEn,
      nameId,
      kcal,
      proteinG,
      carbsG,
      fatG,
      fiberG,
      servingGrams,
      servingLabelEn: servingGrams === null ? null : parseOptionalLabel(form.servingLabelEn),
      servingLabelId: servingGrams === null ? null : parseOptionalLabel(form.servingLabelId),
    },
    error: null,
  };
}
