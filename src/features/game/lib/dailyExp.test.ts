import { describe, expect, it } from 'vitest';

import { estimateDailyExp } from './dailyExp';

describe('estimateDailyExp', () => {
  it('awards workout EXP from sets with a six-set bonus', () => {
    const result = estimateDailyExp({
      sessionSetCounts: [4, 3],
      cardioMinutes: [],
      foodEntryCount: 0,
      foodMealSlots: 0,
      completedQuests: 0,
    });

    expect(result.sets).toBe(7);
    expect(result.workoutExp).toBe(7 * 5 + 50);
    expect(result.activeDay).toBe(true);
    expect(result.streakExp).toBe(30);
  });

  it('caps workout and cardio EXP like the server', () => {
    const result = estimateDailyExp({
      sessionSetCounts: [30, 10],
      cardioMinutes: [40],
      foodEntryCount: 0,
      foodMealSlots: 0,
      completedQuests: 0,
    });

    expect(result.workoutExp).toBe(150);
    expect(result.cardioExp).toBe(90);
    expect(result.baseExp).toBe(240);
  });

  it('counts a complete food day and completed quests', () => {
    const result = estimateDailyExp({
      sessionSetCounts: [],
      cardioMinutes: [],
      foodEntryCount: 4,
      foodMealSlots: 3,
      completedQuests: 2,
    });

    expect(result.foodComplete).toBe(true);
    expect(result.foodExp).toBe(30);
    expect(result.questExp).toBe(80);
    expect(result.totalExp).toBe(30 + 80 + 30);
  });

  it('never exceeds the daily total cap', () => {
    const result = estimateDailyExp({
      sessionSetCounts: [30],
      cardioMinutes: [60],
      foodEntryCount: 5,
      foodMealSlots: 4,
      completedQuests: 5,
    });

    expect(result.totalExp).toBe(420);
  });

  it('ignores invalid negative values', () => {
    const result = estimateDailyExp({
      sessionSetCounts: [-2],
      cardioMinutes: [-10],
      foodEntryCount: 0,
      foodMealSlots: 0,
      completedQuests: -1,
    });

    expect(result.sets).toBe(0);
    expect(result.cardioMinutes).toBe(0);
    expect(result.totalExp).toBe(0);
  });
});
