import { describe, expect, it } from 'vitest';

import { resources } from '@/shared/i18n/resources';
import type {
  Locale,
  TranslationParams,
  TranslationTree,
  TranslationValue,
} from '@/shared/i18n/types';
import { rankUpMessage } from './rankUpMessage';
import type { WorkoutRankUp, WorkoutTripleGold } from './workoutSummary';

function lookup(tree: TranslationTree, key: string): TranslationValue | null {
  const parts = key.split('.');
  let node: TranslationValue | undefined = tree;
  for (const part of parts) {
    if (typeof node !== 'object' || node === null || Array.isArray(node)) return null;
    node = node[part];
  }
  return node ?? null;
}

function translator(locale: Locale) {
  return (key: string, params?: TranslationParams): string => {
    const value = lookup(resources[locale] as TranslationTree, key);
    if (typeof value !== 'string') return key;
    if (!params) return value;
    return value.replace(/\{(\w+)\}/g, (match, name: string) =>
      params[name] === undefined ? match : String(params[name]),
    );
  };
}

function rankUp(overrides: Partial<WorkoutRankUp> = {}): WorkoutRankUp {
  return {
    lift: 'bench',
    fromTier: 'Silver',
    toTier: 'Gold',
    fromDivision: 3,
    toDivision: 1,
    fromRatio: 0.94,
    ratio: 1,
    e1rmKg: 70,
    weightKg: 60,
    reps: 5,
    bodyweightKg: 70,
    ...overrides,
  };
}

function tripleGold(count: number, remaining: WorkoutTripleGold['remaining']): WorkoutTripleGold {
  return { count, total: 3, achieved: count >= 3, remaining };
}

function message(
  locale: Locale,
  value: WorkoutRankUp,
  gold: WorkoutTripleGold | null,
  toRankLabel = 'Gold 1',
): string {
  return rankUpMessage({
    t: translator(locale),
    rankUp: value,
    tripleGold: gold,
    liftName: 'Bench press',
    shortLiftName: 'Bench',
    toRankLabel,
  });
}

describe('rankUpMessage', () => {
  it('matches the second Gold mockup message in Indonesian and English', () => {
    const gold = tripleGold(2, [
      { lift: 'squat', currentE1rmKg: 99.2, targetE1rmKg: 105, gapKg: 5.8 },
    ]);

    expect(message('id', rankUp(), gold)).toBe(
      'Bench jadi lift kedua yang Gold. Tinggal squat untuk Triple Gold.',
    );
    expect(message('en', rankUp(), gold)).toBe(
      'Bench is the second Gold lift. Squat is left for Triple Gold.',
    );
  });

  it('handles first Gold, Triple Gold completion, and later Gold divisions', () => {
    const first = tripleGold(1, [
      { lift: 'squat', currentE1rmKg: null, targetE1rmKg: 105, gapKg: 105 },
      { lift: 'deadlift', currentE1rmKg: null, targetE1rmKg: 140, gapKg: 140 },
    ]);
    expect(message('id', rankUp(), first)).toBe(
      'Lift pertama yang Gold: Bench. Tinggal squat dan deadlift untuk Triple Gold.',
    );

    const complete = tripleGold(3, []);
    expect(message('id', rankUp(), complete)).toBe(
      'Bench jadi lift ketiga yang Gold. Triple Gold tercapai!',
    );

    const laterGold = tripleGold(2, [
      { lift: 'squat', currentE1rmKg: 99.2, targetE1rmKg: 105, gapKg: 5.8 },
    ]);
    expect(
      message(
        'id',
        rankUp({ fromTier: 'Gold', toTier: 'Gold', fromDivision: 2, toDivision: 3 }),
        laterGold,
        'Gold 3',
      ),
    ).toBe('Bench sekarang Gold 3. 2 dari 3 lift sudah Gold.');
  });

  it('uses a generic message for non-Gold promotions and never returns raw keys', () => {
    const bronze = rankUp({
      fromTier: 'Iron',
      toTier: 'Bronze',
      fromDivision: 3,
      toDivision: 1,
    });
    const id = message('id', bronze, tripleGold(0, []), 'Bronze 1');
    const en = message('en', bronze, null, 'Bronze 1');

    expect(id).toBe('Bench press naik ke Bronze 1. Terus naik!');
    expect(en).toBe('Bench press reached Bronze 1. Keep climbing!');
    expect(id).not.toMatch(/training\.rankUp/);
    expect(en).not.toMatch(/training\.rankUp/);
  });
});
