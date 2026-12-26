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
import {
  buildWorkoutSummary,
  collectRankUp,
  collectRankUps,
  isWorkoutSummary,
  postWorkoutRoute,
  summaryRankUps,
  type WorkoutSummaryInput,
} from './workoutSummary';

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

function record(
  id: string,
  e1rm = 100,
  tier: RankTier = 'Gold',
  overrides: Partial<NonNullable<RankLift['all_time']>> = {},
) {
  return {
    record_id: id,
    tier,
    ratio: 1.5,
    e1rm_kg: e1rm,
    weight_kg: 80,
    reps: 5,
    bodyweight_kg: 70,
    achieved_at: '2026-12-14T08:00:00Z',
    ...overrides,
  };
}

function lift(key: 'squat' | 'bench' | 'deadlift', allTime: RankLift['all_time']): RankLift {
  return { lift: key, active: allTime, all_time: allTime, next_tier: null, pending: null };
}

function rankSnapshot(
  records: Partial<Record<'squat' | 'bench' | 'deadlift', RankLift['all_time']>>,
): RankSnapshot {
  return {
    gender: 'male',
    policy: 'standard',
    active_window_days: 180,
    generated_at: '2026-12-14T08:00:00Z',
    lifts: [
      lift('squat', records.squat ?? null),
      lift('bench', records.bench ?? null),
      lift('deadlift', records.deadlift ?? null),
    ],
  };
}

function rankWith(benchRecord: RankLift['all_time']): RankSnapshot {
  return rankSnapshot({ bench: benchRecord });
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
    expect(firstRank.rankUp).toMatchObject({
      lift: 'bench',
      fromTier: null,
      toTier: 'Gold',
      toDivision: 3,
      fromDivision: null,
      ratio: 1.5,
      e1rmKg: 96,
      weightKg: 80,
      reps: 5,
      bodyweightKg: 70,
    });

    const upgraded = buildWorkoutSummary(
      input({
        beforeRank: rankWith(record('record-0', 88, 'Silver')),
        afterRank: rankWith(record('record-1', 96, 'Gold')),
      }),
    );
    expect(upgraded.rankUp).toMatchObject({
      lift: 'bench',
      fromTier: 'Silver',
      toTier: 'Gold',
    });

    const unchanged = buildWorkoutSummary(
      input({
        beforeRank: rankWith(record('record-0', 90, 'Gold')),
        afterRank: rankWith(record('record-1', 96, 'Gold')),
      }),
    );
    expect(unchanged.rankUp).toBeNull();
  });

  it('collects every exercise promotion from one session in lift order', () => {
    const beforeRank = rankSnapshot({
      squat: record('squat-0', 91, 'Silver', {
        ratio: 1.3,
        e1rm_kg: 91,
        weight_kg: 77.5,
      }),
      bench: record('bench-0', 49, 'Iron', {
        ratio: 0.7,
        e1rm_kg: 49,
        weight_kg: 42.5,
      }),
      deadlift: record('deadlift-0', 140, 'Silver', {
        ratio: 2,
        e1rm_kg: 140,
        weight_kg: 120,
      }),
    });
    const afterRank = rankSnapshot({
      squat: record('squat-1', 112, 'Gold', {
        ratio: 1.6,
        e1rm_kg: 112,
        weight_kg: 95,
      }),
      bench: record('bench-1', 63, 'Silver', {
        ratio: 0.9,
        e1rm_kg: 63,
        weight_kg: 55,
      }),
      deadlift: record('deadlift-1', 147, 'Silver', {
        ratio: 2.1,
        e1rm_kg: 147,
        weight_kg: 125,
      }),
    });

    const promotions = collectRankUps(beforeRank, afterRank);
    expect(promotions.map((entry) => entry.lift)).toEqual(['squat', 'bench']);
    expect(promotions[0]).toMatchObject({
      lift: 'squat',
      fromTier: 'Silver',
      toTier: 'Gold',
    });
    expect(promotions[1]).toMatchObject({
      lift: 'bench',
      fromTier: 'Iron',
      toTier: 'Silver',
    });

    const summary = buildWorkoutSummary(
      input({ beforeRank, afterRank, beforeExp: gameSummary(), afterExp: gameSummary() }),
    );
    expect(summary.rankUps).toHaveLength(2);
    expect(summary.rankUp).toEqual(summary.rankUps?.[0]);
    expect(postWorkoutRoute(summary, 'fallback')).toBe(`/rank-up/${summary.workoutId}`);
    expect(isWorkoutSummary(summary)).toBe(true);
    expect(summaryRankUps(summary)).toHaveLength(2);
    expect(summaryRankUps({ rankUp: summary.rankUp, rankUps: undefined })).toEqual([
      summary.rankUp,
    ]);
  });

  it('keeps a single promotion available as rankUp for older callers', () => {
    const beforeRank = rankSnapshot({
      bench: record('bench-0', 49, 'Iron', {
        ratio: 0.7,
        e1rm_kg: 49,
        weight_kg: 42.5,
      }),
    });
    const afterRank = rankSnapshot({
      bench: record('bench-1', 63, 'Silver', {
        ratio: 0.9,
        e1rm_kg: 63,
        weight_kg: 55,
      }),
    });

    expect(collectRankUp(beforeRank, afterRank)).toMatchObject({
      lift: 'bench',
      toTier: 'Silver',
    });
    expect(collectRankUps(beforeRank, afterRank)).toHaveLength(1);
  });

  it('derives division, next division gap, and source set for rank-up', () => {
    const summary = buildWorkoutSummary(
      input({
        beforeRank: rankWith(
          record('record-0', 65.8, 'Silver', {
            ratio: 0.94,
            e1rm_kg: 65.8,
            weight_kg: 55,
          }),
        ),
        afterRank: rankWith(
          record('record-1', 70, 'Gold', {
            ratio: 1,
            e1rm_kg: 70,
            weight_kg: 60,
          }),
        ),
      }),
    );

    expect(summary.rankUp).toMatchObject({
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
      nextDivision: {
        tier: 'Gold',
        division: 2,
        targetE1rmKg: 74.67,
        gapKg: 4.67,
      },
    });
  });

  it('detects a division increase inside the same tier', () => {
    const summary = buildWorkoutSummary(
      input({
        beforeRank: rankWith(
          record('record-0', 56, 'Silver', {
            ratio: 0.8,
            e1rm_kg: 56,
            weight_kg: 48,
          }),
        ),
        afterRank: rankWith(
          record('record-1', 65.8, 'Silver', {
            ratio: 0.94,
            e1rm_kg: 65.8,
            weight_kg: 55,
          }),
        ),
      }),
    );

    expect(summary.rankUp).toMatchObject({
      lift: 'bench',
      fromTier: 'Silver',
      toTier: 'Silver',
      fromDivision: 1,
      toDivision: 3,
    });
  });

  it('detects a one-step division increase such as Gold 1 to Gold 2', () => {
    const summary = buildWorkoutSummary(
      input({
        beforeRank: rankWith(
          record('record-0', 71.4, 'Gold', {
            ratio: 1.02,
            e1rm_kg: 71.4,
            weight_kg: 60,
          }),
        ),
        afterRank: rankWith(
          record('record-1', 75.6, 'Gold', {
            ratio: 1.08,
            e1rm_kg: 75.6,
            weight_kg: 60,
          }),
        ),
      }),
    );

    expect(summary.rankUp).toMatchObject({
      lift: 'bench',
      fromTier: 'Gold',
      toTier: 'Gold',
      fromDivision: 1,
      toDivision: 2,
      ratio: 1.08,
      e1rmKg: 75.6,
    });
  });

  it('does not guess a rank up or personal best without a before snapshot', () => {
    const summary = buildWorkoutSummary(
      input({
        beforeRank: null,
        afterRank: rankWith(record('record-1', 96, 'Gold')),
      }),
    );

    expect(summary.rankUp).toBeNull();
    expect(summary.personalBests).toEqual([]);
  });

  it('reports a pending >20% promotion only after the record is confirmed', () => {
    const beforeRank = rankWith(
      record('record-0', 65.8, 'Silver', {
        ratio: 0.94,
        e1rm_kg: 65.8,
        weight_kg: 55,
      }),
    );
    const pendingLift = lift(
      'bench',
      record('record-0', 65.8, 'Silver', {
        ratio: 0.94,
        e1rm_kg: 65.8,
        weight_kg: 55,
      }),
    );
    pendingLift.pending = {
      record_id: 'record-pending',
      e1rm_kg: 84,
      ratio: 1.2,
      achieved_at: '2026-12-14T08:00:00Z',
    };
    const afterPending: RankSnapshot = {
      ...beforeRank,
      lifts: [lift('squat', null), pendingLift, lift('deadlift', null)],
    };

    const pendingSummary = buildWorkoutSummary(input({ beforeRank, afterRank: afterPending }));
    expect(pendingSummary.rankUp).toBeNull();
    expect(postWorkoutRoute(pendingSummary, 'fallback')).toBe(
      `/workout-summary/${pendingSummary.workoutId}`,
    );

    const confirmedRank = rankWith(
      record('record-pending', 84, 'Gold', {
        ratio: 1.2,
        e1rm_kg: 84,
        weight_kg: 70,
      }),
    );
    expect(collectRankUp(afterPending, confirmedRank)).toMatchObject({
      lift: 'bench',
      fromTier: 'Silver',
      toTier: 'Gold',
      fromDivision: 3,
      toDivision: 3,
    });
  });

  it('computes Triple Gold progress and the remaining lift gap', () => {
    const summary = buildWorkoutSummary(
      input({
        afterRank: rankSnapshot({
          bench: record('bench-1', 70, 'Gold', {
            ratio: 1,
            e1rm_kg: 70,
            weight_kg: 60,
          }),
          deadlift: record('deadlift-1', 140, 'Gold', {
            ratio: 2,
            e1rm_kg: 140,
          }),
          squat: record('squat-1', 99.2, 'Silver', {
            ratio: 99.2 / 70,
            e1rm_kg: 99.2,
          }),
        }),
      }),
    );

    expect(summary.tripleGold).toEqual({
      count: 2,
      total: 3,
      achieved: false,
      remaining: [
        {
          lift: 'squat',
          currentE1rmKg: 99.2,
          targetE1rmKg: 105,
          gapKg: 5.8,
        },
      ],
    });
  });

  it('records EXP and Protein breakdown for the reward cards', () => {
    const draft = draftWithSets(Array(9).fill('60'), Array(9).fill('5'));
    const summary = buildWorkoutSummary(
      input({
        draft,
        beforeExp: gameSummary({
          totalExp: 1180,
          proteinBalance: 150,
          questExp: 0,
          streakExp: 0,
          completedQuests: 1,
        }),
        afterExp: gameSummary({
          totalExp: 1305,
          proteinBalance: 165,
          questExp: 0,
          streakExp: 30,
          completedQuests: 1,
          currentStreak: 5,
        }),
      }),
    );

    expect(summary.expEarned).toBe(125);
    expect(summary.expBreakdown).toEqual({
      setCount: 9,
      setExp: 45,
      sessionBonus: 50,
      questExp: 0,
      streakExp: 30,
    });
    expect(summary.proteinEarned).toBe(15);
    expect(summary.proteinBreakdown).toEqual({
      session: 15,
      quests: 0,
      level: 0,
      other: 0,
    });
  });
});

describe('postWorkoutRoute', () => {
  it('shows rank-up before summary only when a tier or division increased', () => {
    const promoted = buildWorkoutSummary(input());
    expect(promoted.rankUp).not.toBeNull();
    expect(postWorkoutRoute(promoted, 'fallback')).toBe(`/rank-up/${promoted.workoutId}`);

    const divisionUp = buildWorkoutSummary(
      input({
        beforeRank: rankWith(
          record('record-0', 56, 'Silver', {
            ratio: 0.8,
            e1rm_kg: 56,
            weight_kg: 48,
          }),
        ),
        afterRank: rankWith(
          record('record-1', 65.8, 'Silver', {
            ratio: 0.94,
            e1rm_kg: 65.8,
            weight_kg: 55,
          }),
        ),
      }),
    );
    expect(divisionUp.rankUp).toMatchObject({ fromTier: 'Silver', toTier: 'Silver' });
    expect(postWorkoutRoute(divisionUp, 'fallback')).toBe(`/rank-up/${divisionUp.workoutId}`);

    const unchanged = buildWorkoutSummary(
      input({
        beforeRank: rankWith(record('record-0', 90, 'Gold')),
        afterRank: rankWith(record('record-1', 96, 'Gold')),
      }),
    );
    expect(unchanged.rankUp).toBeNull();
    expect(postWorkoutRoute(unchanged, 'fallback')).toBe(`/workout-summary/${unchanged.workoutId}`);
    expect(postWorkoutRoute(null, 'fallback')).toBe('/workout-summary/fallback');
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
    expect(
      isWorkoutSummary({
        ...summary,
        rankUp: { lift: 'bench', fromTier: null, toTier: 'Gold', toDivision: 4 },
      }),
    ).toBe(false);
    expect(
      isWorkoutSummary({
        ...summary,
        rankUps: [{ lift: 'bench', fromTier: null, toTier: 'Gold', toDivision: 4 }],
      }),
    ).toBe(false);
    expect(
      isWorkoutSummary({
        ...summary,
        tripleGold: { count: '2', total: 3, achieved: false, remaining: [] },
      }),
    ).toBe(false);
    expect(
      isWorkoutSummary({
        ...summary,
        expBreakdown: {
          setCount: 1,
          setExp: '5',
          sessionBonus: 0,
          questExp: 0,
          streakExp: 0,
        },
      }),
    ).toBe(false);
    expect(
      isWorkoutSummary({
        ...summary,
        proteinBreakdown: {
          session: '15',
          quests: 0,
          level: 0,
          other: 0,
        },
      }),
    ).toBe(false);
    expect(isWorkoutSummary(null)).toBe(false);
  });

  it('accepts legacy summaries without origin, rank details, breakdowns, or routine fields', () => {
    const legacy = JSON.parse(JSON.stringify(buildWorkoutSummary(input())));
    delete legacy.origin;
    delete legacy.rankUp;
    delete legacy.rankUps;
    delete legacy.tripleGold;
    delete legacy.expBreakdown;
    delete legacy.proteinBreakdown;
    delete legacy.routineExercises;

    expect(isWorkoutSummary(legacy)).toBe(true);
  });
});
