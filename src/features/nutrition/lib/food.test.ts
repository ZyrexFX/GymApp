import { describe, expect, it } from 'vitest';

import {
  foodAlternateName,
  foodMatchesFilter,
  foodName,
  parseFoodSource,
  servingKcal,
  validateCustomFoodForm,
  type CustomFoodFormValues,
} from '@/features/nutrition/lib/food';
import type { SavedFood } from '@/features/nutrition/types';

function makeFood(overrides: Partial<SavedFood> = {}): SavedFood {
  return {
    id: 'food-1',
    source: 'usda',
    sourceRef: '171077',
    nameEn: 'Chicken breast, skinless, raw',
    nameId: 'Dada ayam tanpa kulit, mentah',
    kcal: 120,
    proteinG: 22.5,
    carbsG: 0,
    fatG: 2.62,
    fiberG: 0,
    servingGrams: null,
    servingLabelEn: null,
    servingLabelId: null,
    isCustom: false,
    ...overrides,
  };
}

function makeForm(overrides: Partial<CustomFoodFormValues> = {}): CustomFoodFormValues {
  return {
    nameEn: 'Homemade tempeh',
    nameId: 'Tempe buatan',
    kcal: '190',
    protein: '20',
    carbs: '9',
    fat: '10',
    fiber: '4,5',
    servingGrams: '100',
    servingLabelEn: '1 block',
    servingLabelId: '1 papan',
    ...overrides,
  };
}

describe('parseFoodSource', () => {
  it('accepts the known sources only', () => {
    expect(parseFoodSource('usda')).toBe('usda');
    expect(parseFoodSource('recipe')).toBe('recipe');
    expect(parseFoodSource('openfoodfacts')).toBe('openfoodfacts');
    expect(parseFoodSource('fatsecret')).toBe('fatsecret');
    expect(parseFoodSource('custom')).toBe('custom');
    expect(parseFoodSource('open_food_facts')).toBeNull();
    expect(parseFoodSource(null)).toBeNull();
  });
});

describe('food names', () => {
  it('uses the active locale and falls back to the other language', () => {
    const food = makeFood({ nameId: '' });
    expect(foodName(food, 'en')).toBe('Chicken breast, skinless, raw');
    expect(foodName(food, 'id')).toBe('Chicken breast, skinless, raw');

    const translated = makeFood();
    expect(foodName(translated, 'id')).toBe('Dada ayam tanpa kulit, mentah');
    expect(foodName(translated, 'en')).toBe('Chicken breast, skinless, raw');
  });

  it('shows the alternate name only when it differs', () => {
    expect(foodAlternateName(makeFood(), 'id')).toBe('Chicken breast, skinless, raw');
    expect(foodAlternateName(makeFood(), 'en')).toBe('Dada ayam tanpa kulit, mentah');
    expect(foodAlternateName(makeFood({ nameId: 'Almond', nameEn: 'Almond' }), 'en')).toBeNull();
    expect(foodAlternateName(makeFood({ nameEn: '' }), 'en')).toBeNull();
  });
});

describe('foodMatchesFilter', () => {
  it('matches every source or one specific source', () => {
    expect(foodMatchesFilter(makeFood(), 'all')).toBe(true);
    expect(foodMatchesFilter(makeFood(), 'usda')).toBe(true);
    expect(foodMatchesFilter(makeFood(), 'recipe')).toBe(false);
    expect(foodMatchesFilter(makeFood({ source: 'openfoodfacts' }), 'openfoodfacts')).toBe(true);
    expect(foodMatchesFilter(makeFood({ source: 'fatsecret' }), 'fatsecret')).toBe(true);
    expect(foodMatchesFilter(makeFood({ source: 'fatsecret' }), 'openfoodfacts')).toBe(false);
    expect(foodMatchesFilter(makeFood({ source: 'custom' }), 'custom')).toBe(true);
  });
});

describe('servingKcal', () => {
  it('scales per-100 g energy to the household serving', () => {
    expect(servingKcal(makeFood({ servingGrams: 158 }))).toBe(190);
    expect(servingKcal(makeFood())).toBeNull();
  });
});

describe('validateCustomFoodForm', () => {
  it('parses comma decimals and trims labels', () => {
    expect(validateCustomFoodForm(makeForm())).toEqual({
      values: {
        nameEn: 'Homemade tempeh',
        nameId: 'Tempe buatan',
        kcal: 190,
        proteinG: 20,
        carbsG: 9,
        fatG: 10,
        fiberG: 4.5,
        servingGrams: 100,
        servingLabelEn: '1 block',
        servingLabelId: '1 papan',
      },
      error: null,
    });
  });

  it('defaults blank fiber to zero and drops labels without a serving', () => {
    expect(
      validateCustomFoodForm(
        makeForm({ fiber: '', servingGrams: '', servingLabelEn: '1 block', servingLabelId: '' }),
      ),
    ).toEqual({
      values: {
        nameEn: 'Homemade tempeh',
        nameId: 'Tempe buatan',
        kcal: 190,
        proteinG: 20,
        carbsG: 9,
        fatG: 10,
        fiberG: 0,
        servingGrams: null,
        servingLabelEn: null,
        servingLabelId: null,
      },
      error: null,
    });
  });

  it('requires at least one name', () => {
    expect(validateCustomFoodForm(makeForm({ nameEn: '   ', nameId: '' }))).toEqual({
      values: null,
      error: 'name',
    });
  });

  it('validates calories and every macro', () => {
    expect(validateCustomFoodForm(makeForm({ kcal: '' }))).toEqual({
      values: null,
      error: 'kcal',
    });
    expect(validateCustomFoodForm(makeForm({ kcal: '1000.1' }))).toEqual({
      values: null,
      error: 'kcal',
    });
    expect(validateCustomFoodForm(makeForm({ protein: '200.1' }))).toEqual({
      values: null,
      error: 'protein',
    });
    expect(validateCustomFoodForm(makeForm({ carbs: '-1' }))).toEqual({
      values: null,
      error: 'carbs',
    });
    expect(validateCustomFoodForm(makeForm({ fat: 'abc' }))).toEqual({
      values: null,
      error: 'fat',
    });
    expect(validateCustomFoodForm(makeForm({ fiber: '201' }))).toEqual({
      values: null,
      error: 'fiber',
    });
  });

  it('keeps the serving between 1 and 5000 g', () => {
    expect(validateCustomFoodForm(makeForm({ servingGrams: '0' }))).toEqual({
      values: null,
      error: 'serving',
    });
    expect(validateCustomFoodForm(makeForm({ servingGrams: '5001' }))).toEqual({
      values: null,
      error: 'serving',
    });
    expect(validateCustomFoodForm(makeForm({ servingGrams: '250' }))).toMatchObject({
      error: null,
      values: { servingGrams: 250 },
    });
  });
});
