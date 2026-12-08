import type { Database } from '@/shared/supabase/database.types';

export type FoodRow = Database['public']['Tables']['foods']['Row'];

export type FoodSource = 'usda' | 'recipe' | 'custom';

export const FOOD_SOURCES: FoodSource[] = ['usda', 'recipe', 'custom'];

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
