import type {
  FoodEntryRow,
  FoodRow,
  NutritionPreferenceRow,
  NutritionTargetRow,
} from '@/shared/supabase/database.types';

export type { FoodEntryRow, FoodRow, NutritionPreferenceRow, NutritionTargetRow };

export type FoodSource = 'usda' | 'recipe' | 'openfoodfacts' | 'fatsecret' | 'custom';

export const FOOD_SOURCES: FoodSource[] = [
  'usda',
  'recipe',
  'openfoodfacts',
  'fatsecret',
  'custom',
];

export type FoodFilter = 'all' | FoodSource;

/** Satu baris makanan dengan nilai gizi per 100 g. */
export type SavedFood = {
  id: string;
  source: FoodSource;
  sourceRef: string | null;
  nameEn: string;
  nameId: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  servingGrams: number | null;
  servingLabelEn: string | null;
  servingLabelId: string | null;
  isCustom: boolean;
};

export type CustomFoodInput = {
  nameEn: string;
  nameId: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  servingGrams: number | null;
  servingLabelEn: string | null;
  servingLabelId: string | null;
};

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export type NutritionGoal = 'cutting' | 'maintenance' | 'bulking';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

/** Target harian yang dihitung server dari profil dan berat terakhir. */
export type SavedNutritionTarget = {
  goal: NutritionGoal;
  activityLevel: ActivityLevel;
  weightKg: number;
  heightCm: number;
  ageYears: number;
  bmi: number;
  proteinReferenceKg: number;
  bmrKcal: number;
  tdeeKcal: number;
  caloriesKcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  clampedToBmr: boolean;
  computedOn: string;
};

/**
 * Satu entri diary. Nilai per 100 g dan total porsi disimpan sebagai salinan,
 * jadi entri tetap terbaca walau makanan asalnya dihapus atau diedit.
 */
export type SavedFoodEntry = {
  id: string;
  foodId: string | null;
  source: FoodSource;
  mealSlot: MealSlot;
  nameEn: string;
  nameId: string;
  quantityG: number;
  servingLabelEn: string | null;
  servingLabelId: string | null;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  localDate: string;
  recordedAt: string;
};

export type DayTotals = {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
};

export type FoodEntryInput = {
  entryId: string | null;
  foodId: string | null;
  mealSlot: MealSlot;
  quantityG: number;
  servingLabelEn: string | null;
  servingLabelId: string | null;
  localDate: string;
  recordedAt: string;
};
