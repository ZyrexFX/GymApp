import { describe, expect, it } from 'vitest';

import type { RankTier } from '@/contracts';
import type { GameSummary } from '@/features/game/types';
import type { RankLift, RankSnapshot } from '@/features/rank/types';
import {
  createExerciseDraft,
  createSetDraft,
  createWorkoutDraft,
} from '@/features/training/lib/workoutDraft';
import type { WorkoutDraft, WorkoutExerciseInfo } from '@/features/training/types';
import { buildWorkoutSummary, isWorkoutSummary, type WorkoutSummaryInput } from './workoutSummary';

const bench: WorkoutExerciseInfo = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'bench_press',
  nameEn: 'Bench press',
  nameId: 'Bench press',
  liftKey: 'bench',
};

function draftWithSets(weights: string[], reps: string[]): WorkoutDraft {
  const sets = weights.map((weightKg, index) => ({
    ...createSetDraft({ weightKg, reps: reps[index] }),
    completed: true,
  }));

  return {
    ...createWorkoutDraft({
      localDate: '2026-12-14',
      now: new Date('2026-12-14T08:00:00Z'),
    }),
    name: 'Push day',
    exercises: [createExerciseDraft(bench, sets)],
  };
}

function gameSummary(overrides: Partial<GameSummary> = {}): GameSummary {
  return {
    totalExp: 1200,
    currentLevel: 6,
    highestLevel: 6,
    skillPointsEarned: 2,
    proteinBalance: 300,
    localDate: '2026-12-14',
    questExp: 40,
    streakExp: 30,
    currentStreak: 4,
    quests: [
      { category: 'activity', key: 'activity_sets', completed: false },
      { category: 'nutrition', key: 'nutrition_meals', completed: true },
      { category: 'light', key: 'light_weigh_in', completed: false },
    ],
    completedQuests: 1,
    ...overrides,
  };
}

function record(id: string, e1rm = 100, tier: RankTier = 'Gold') {
  return {
    record_id: id,
    tier,
    ratio: 1.5,
    e1rm_kg: e1rm,
    weight_kg: 80,
    reps: 5,
    bodyweight_kg: 70,
    achieved_at: '2026-12-14T08:00:00Z',
  };
}

function lift(key: 'squat' | 'bench' | 'deadlift', allTime: RankLift['all_time']): RankLift {
  return { lift: key, active: allTime, all_time: allTime, next_tier: null, pending: null };
}

function rankWith(benchRecord: RankLift['all_time']): RankSnapshot {
  return {
    gender: 'male',
    policy: 'standard',
    active_window_days: 180,
    generated_at: '2026-12-14T08:00:00Z',
    lifts: [lift('squat', null), lift('bench', benchRecord), lift('deadlift', null)],
  };
}

function input(overrides: Partial<WorkoutSummaryInput> = {}): WorkoutSummaryInput {
  return {
    draft: draftWithSets(['80', '82.5'], ['5', '5']),
    beforeExp: gameSummary({ totalExp: 1180, proteinBalance: 295 }),
    afterExp: gameSummary({
      totalExp: 1310,
      proteinBalance: 320,
      completedQuests: 2,
      currentStreak: 5,
    }),
    beforeRank: rankWith(null),
    afterRank: rankWith(record('record-1', 96)),
    savedAt: '2026-12-14T08:10:00Z',
    ...overrides,
  };
}

describe('buildWorkoutSummary', () => {
  it('reads volume and reward deltas from the two snapshots', () => {
    const sample = input();
    const summary = buildWorkoutSummary(sample);

    expect(summary.workoutId).toBe(sample.draft.id);
    expect(summary.name).toBe('Push day');
    expect(summary.setCount).toBe(2);
    expect(summary.completedCount).toBe(2);
    expect(summary.volumeKg).toBe(80 * 5 + 82.5 * 5);
    expect(summary.expEarned).toBe(130);
    expect(summary.proteinEarned).toBe(25);
    expect(summary.questsCompleted).toBe(1);
    expect(summary.questTotal).toBe(3);
    expect(summary.streak).toBe(5);
  });

  it('detects a level up between snapshots', () => {
    const summary = buildWorkoutSummary(
      input({
        beforeExp: gameSummary({ totalExp: 1180, currentLevel: 5 }),
        afterExp: gameSummary({ totalExp: 1310, currentLevel: 6 }),
      }),
    );

    expect(summary.leveledUp).toBe(true);
    expect(summary.level).toBe(6);
  });

  it('lists personal bests that changed record', () => {
    const summary = buildWorkoutSummary(input());

    expect(summary.personalBests).toHaveLength(1);
    expect(summary.personalBests[0]).toMatchObject({
      lift: 'bench',
      tier: 'Gold',
      e1rmKg: 96,
    });
  });

  it('does not report a personal best when the record is unchanged', () => {
    const summary = buildWorkoutSummary(input({ beforeRank: rankWith(record('record-1', 96)) }));

    expect(summary.personalBests).toEqual([]);
  });

  it('records how long the session ran', () => {
    const draft = { ...draftWithSets(['80'], ['5']), startedAt: '2026-12-14T08:00:00Z' };
    const summary = buildWorkoutSummary(input({ draft }));

    expect(summary.durationSeconds).toBe(10 * 60);
    expect(isWorkoutSummary(summary)).toBe(true);
    expect(isWorkoutSummary({ ...summary, durationSeconds: '10m' })).toBe(false);
  });

  it('falls back to zero rewards when snapshots are unavailable', () => {
    const summary = buildWorkoutSummary(
      input({ beforeExp: null, afterExp: null, beforeRank: null, afterRank: null }),
    );

    expect(summary.expEarned).toBe(0);
    expect(summary.proteinEarned).toBe(0);
    expect(summary.personalBests).toEqual([]);
    expect(summary.volumeKg).toBe(80 * 5 + 82.5 * 5);
  });

  it('records origin and keeps routine exercises only for fresh sessions', () => {
    const fresh = buildWorkoutSummary(input());
    expect(fresh.origin).toBe('fresh');
    expect(fresh.routineExercises).toHaveLength(1);
    expect(fresh.routineExercises?.[0].sets[0]).toMatchObject({
      weightKg: '80',
      reps: '5',
      setType: 'working',
    });

    const routine = buildWorkoutSummary(input({ origin: 'routine' }));
    expect(routine.origin).toBe('routine');
    expect(routine.routineExercises).toBeUndefined();
  });

  it('detects a rank tier increase on the session', () => {
    const firstRank = buildWorkoutSummary(input());
    expect(firstRank.rankUp).toEqual({ lift: 'bench', fromTier: null, toTier: 'Gold' });

    const upgraded = buildWorkoutSummary(
      input({
        beforeRank: rankWith(record('record-0', 88, 'Silver')),
        afterRank: rankWith(record('record-1', 96, 'Gold')),
      }),
    );
    expect(upgraded.rankUp).toEqual({ lift: 'bench', fromTier: 'Silver', toTier: 'Gold' });

    const unchanged = buildWorkoutSummary(
      input({
        beforeRank: rankWith(record('record-0', 90, 'Gold')),
        afterRank: rankWith(record('record-1', 96, 'Gold')),
      }),
    );
    expect(unchanged.rankUp).toBeNull();
  });
});

describe('isWorkoutSummary', () => {
  it('accepts a built summary and rejects malformed values', () => {
    const summary = buildWorkoutSummary(input());

    expect(isWorkoutSummary(summary)).toBe(true);
    expect(isWorkoutSummary({ ...summary, version: 2 })).toBe(false);
    expect(isWorkoutSummary({ ...summary, origin: 'imported' })).toBe(false);
    expect(isWorkoutSummary({ ...summary, routineExercises: [{ exercise: bench }] })).toBe(false);
    expect(isWorkoutSummary({ ...summary, personalBests: [{ lift: 'row' }] })).toBe(false);
    expect(isWorkoutSummary(null)).toBe(false);
  });

  it('accepts legacy summaries without origin and routine fields', () => {
    const legacy = JSON.parse(JSON.stringify(buildWorkoutSummary(input())));
    delete legacy.origin;
    delete legacy.rankUp;
    delete legacy.routineExercises;

    expect(isWorkoutSummary(legacy)).toBe(true);
  });
});
