import { describe, expect, it } from 'vitest';

import { expForLevel, levelProgress, normalizeGameSummary } from './gameSummary';

const valid = {
  total_exp: 640,
  current_level: 12,
  highest_level: 12,
  skill_points_earned: 4,
  protein_balance: 395,
  local_date: '2026-12-14',
  quest_exp: 40,
  streak_exp: 30,
  current_streak: 7,
  quests: [
    { category: 'activity', key: 'activity_sets', completed: false },
    { category: 'nutrition', key: 'nutrition_meals', completed: true },
    { category: 'light', key: 'light_cardio', completed: false },
  ],
  completed_quests: 1,
};

describe('normalizeGameSummary', () => {
  it('maps the snake_case payload from get_my_exp', () => {
    const summary = normalizeGameSummary(valid);
    expect(summary?.totalExp).toBe(640);
    expect(summary?.currentLevel).toBe(12);
    expect(summary?.currentStreak).toBe(7);
    expect(summary?.quests).toHaveLength(3);
    expect(summary?.completedQuests).toBe(1);
  });

  it('drops unknown quests and fills safe defaults', () => {
    const summary = normalizeGameSummary({
      ...valid,
      quests: [{ category: 'mystery', key: 'activity_sets', completed: true }],
    });
    expect(summary?.quests).toEqual([]);
    expect(summary?.completedQuests).toBe(1);
  });

  it('returns null for values that are not summaries', () => {
    expect(normalizeGameSummary(null)).toBeNull();
    expect(normalizeGameSummary('nope')).toBeNull();
    expect(normalizeGameSummary([])).toBeNull();
  });
});

describe('levelProgress', () => {
  it('matches the server level thresholds', () => {
    expect(expForLevel(1)).toBe(0);
    expect(expForLevel(2)).toBe(100);
    expect(expForLevel(3)).toBe(300);
  });

  it('reports EXP inside the current level', () => {
    const progress = levelProgress(350, 3);
    expect(progress.startExp).toBe(300);
    expect(progress.endExp).toBe(600);
    expect(progress.currentExp).toBe(50);
    expect(progress.remainingExp).toBe(250);
    expect(progress.ratio).toBeCloseTo(50 / 300);
  });

  it('clamps values at the top of the range', () => {
    const progress = levelProgress(99999, 3);
    expect(progress.ratio).toBe(1);
    expect(progress.remainingExp).toBe(0);
  });
});
