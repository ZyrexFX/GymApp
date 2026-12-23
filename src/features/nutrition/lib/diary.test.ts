import { describe, expect, it } from 'vitest';

import {
  dateFromLocalDate,
  dayCompletion,
  emptyDayTotals,
  entryAsFood,
  isKnownSource,
  macroRatio,
  parseActivityLevel,
  parseMealSlot,
  parseNutritionGoal,
  previewEntry,
  shiftLocalDate,
  sumDayTotals,
  validateEntryQuantity,
} from '@/features/nutrition/lib/diary';
import type { SavedFoodEntry } from '@/features/nutrition/types';

function makeEntry(overrides: Partial<SavedFoodEntry> = {}): SavedFoodEntry {
  return {
    id: 'entry-1',
    foodId: 'food-1',
    source: 'usda',
    mealSlot: 'breakfast',
    nameEn: 'Chicken breast, skinless, raw',
    nameId: 'Dada ayam tanpa kulit, mentah',
    quantityG: 150,
    servingLabelEn: null,
    servingLabelId: null,
    kcalPer100g: 120,
    proteinPer100g: 22.5,
    carbsPer100g: 0,
    fatPer100g: 2.62,
    fiberPer100g: 0,
    kcal: 180,
    proteinG: 33.75,
    carbsG: 0,
    fatG: 3.93,
    fiberG: 0,
    localDate: '2026-12-09',
    recordedAt: '2026-12-09T08:00:00.000Z',
    ...overrides,
  };
}

describe('parser nilai database', () => {
  it('accepts only known meal slots, goals, and activity levels', () => {
    expect(parseMealSlot('breakfast')).toBe('breakfast');
    expect(parseMealSlot('brunch')).toBeNull();
    expect(parseNutritionGoal('cutting')).toBe('cutting');
    expect(parseNutritionGoal('recomp')).toBeNull();
    expect(parseActivityLevel('very_active')).toBe('very_active');
    expect(parseActivityLevel('sometimes')).toBeNull();
    expect(isKnownSource('recipe')).toBe(true);
    expect(isKnownSource('openfoodfacts')).toBe(true);
    expect(isKnownSource('fatsecret')).toBe(true);
    expect(isKnownSource('open_food_facts')).toBe(false);
  });
});

describe('sumDayTotals', () => {
  it('sums every macro across entries', () => {
    const totals = sumDayTotals([
      makeEntry(),
      makeEntry({
        id: 'entry-2',
        kcal: 220,
        proteinG: 10,
        carbsG: 30,
        fatG: 5,
        fiberG: 4,
      }),
    ]);

    expect(totals).toEqual({
      kcal: 400,
      proteinG: 43.75,
      carbsG: 30,
      fatG: 8.93,
      fiberG: 4,
    });
  });

  it('returns zeros for an empty day', () => {
    expect(sumDayTotals([])).toEqual(emptyDayTotals());
  });
});

describe('dayCompletion', () => {
  it('needs at least 3 entries across 2 meal times', () => {
    const twoEntries = [makeEntry(), makeEntry({ id: 'e2', mealSlot: 'lunch' })];
    expect(dayCompletion(twoEntries)).toMatchObject({
      complete: false,
      entryCount: 2,
      mealSlots: 2,
    });

    const threeInOneMeal = [makeEntry(), makeEntry({ id: 'e2' }), makeEntry({ id: 'e3' })];
    expect(dayCompletion(threeInOneMeal)).toMatchObject({
      complete: false,
      entryCount: 3,
      mealSlots: 1,
    });

    const threeAcrossTwo = [
      makeEntry(),
      makeEntry({ id: 'e2' }),
      makeEntry({ id: 'e3', mealSlot: 'dinner' }),
    ];
    expect(dayCompletion(threeAcrossTwo)).toMatchObject({
      complete: true,
      entryCount: 3,
      mealSlots: 2,
    });
  });
});

describe('macroRatio', () => {
  it('clamps progress between zero and one', () => {
    expect(macroRatio(50, 100)).toBe(0.5);
    expect(macroRatio(150, 100)).toBe(1);
    expect(macroRatio(-10, 100)).toBe(0);
    expect(macroRatio(50, 0)).toBe(0);
    expect(macroRatio(Number.NaN, 100)).toBe(0);
  });
});

describe('validateEntryQuantity', () => {
  it('accepts comma decimals within the database limits', () => {
    expect(validateEntryQuantity('62,5')).toEqual({ quantityG: 62.5, error: null });
    expect(validateEntryQuantity('0.1')).toEqual({ quantityG: 0.1, error: null });
    expect(validateEntryQuantity('5000')).toEqual({ quantityG: 5000, error: null });
  });

  it('rejects zero, out-of-range, and unparsable portions', () => {
    for (const value of ['0', '0.09', '5001', '', 'abc', '-10']) {
      expect(validateEntryQuantity(value)).toEqual({
        quantityG: null,
        error: 'invalid_quantity',
      });
    }
  });
});

describe('previewEntry', () => {
  it('scales per-100 g values to the portion', () => {
    expect(
      previewEntry({ kcal: 120, proteinG: 22.5, carbsG: 0, fatG: 2.62, fiberG: 1.1 }, 150),
    ).toEqual({ kcal: 180, proteinG: 33.75, carbsG: 0, fatG: 3.93, fiberG: 1.65 });
  });

  it('keeps per-100 g values for a 100 g portion', () => {
    expect(previewEntry({ kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, fiberG: 0 }, 100)).toEqual(
      { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, fiberG: 0 },
    );
  });
});

describe('entryAsFood', () => {
  it('rebuilds a food snapshot for editing an existing entry', () => {
    const food = entryAsFood(
      makeEntry({
        servingLabelEn: '1 plate',
        servingLabelId: '1 piring',
      }),
    );

    expect(food).toMatchObject({
      id: 'food-1',
      source: 'usda',
      nameEn: 'Chicken breast, skinless, raw',
      nameId: 'Dada ayam tanpa kulit, mentah',
      kcal: 120,
      proteinG: 22.5,
      servingLabelEn: '1 plate',
      servingLabelId: '1 piring',
      isCustom: false,
    });
  });

  it('uses the entry id when the catalog food was deleted', () => {
    const food = entryAsFood(makeEntry({ foodId: null, source: 'custom' }));
    expect(food.id).toBe('entry-1');
    expect(food.isCustom).toBe(true);
  });
});

describe('shiftLocalDate', () => {
  it('moves across month, year, and leap-day boundaries', () => {
    expect(shiftLocalDate('2026-12-09', 1)).toBe('2026-12-10');
    expect(shiftLocalDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftLocalDate('2027-01-01', -1)).toBe('2026-12-31');
    expect(shiftLocalDate('2028-02-28', 1)).toBe('2028-02-29');
    expect(shiftLocalDate('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('keeps the input when the date is invalid', () => {
    expect(shiftLocalDate('not-a-date', 1)).toBe('not-a-date');
  });

  it('creates a local date anchored at noon UTC', () => {
    expect(dateFromLocalDate('2026-12-09').toISOString()).toBe('2026-12-09T12:00:00.000Z');
  });
});
