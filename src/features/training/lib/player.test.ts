import { describe, expect, it } from 'vitest';

import {
  createExerciseDraft,
  createSetDraft,
  createWorkoutDraft,
} from '@/features/training/lib/workoutDraft';
import type { WorkoutExerciseInfo } from '@/features/training/types';
import {
  adjustWeight,
  extendRestState,
  lastWeightOfExercise,
  MAX_SESSION_SECONDS,
  playerProgress,
  previousSetForSet,
  previousWeightForSet,
  QUICK_WEIGHT_ADDS,
  REP_PRESETS,
  REST_SECONDS,
  REST_STEP_SECONDS,
  restSecondsRemaining,
  sessionStartedAt,
  startRestState,
  subtractRestState,
  workoutElapsedSeconds,
} from './player';

const squat: WorkoutExerciseInfo = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'back_squat',
  nameEn: 'Back squat',
  nameId: 'Back squat',
  liftKey: 'squat',
};

const bench: WorkoutExerciseInfo = {
  id: '22222222-2222-4222-8222-222222222222',
  slug: 'bench_press',
  nameEn: 'Bench press',
  nameId: 'Bench press',
  liftKey: 'bench',
};

function buildDraft() {
  const squatSets = [
    { ...createSetDraft({ weightKg: '95', reps: '5' }), completed: true },
    createSetDraft({ weightKg: '', reps: '5' }),
  ];
  const benchSets = [createSetDraft({ weightKg: '', reps: '8' })];

  const draft = {
    ...createWorkoutDraft({ localDate: '2026-12-14' }),
    exercises: [createExerciseDraft(squat, squatSets), createExerciseDraft(bench, benchSets)],
  };

  return draft;
}

describe('adjustWeight', () => {
  it('adds 2.5 kg from an empty field', () => {
    expect(adjustWeight('')).toBe('2.5');
  });

  it('handles decimals without floating point noise', () => {
    expect(adjustWeight('95', 2.5)).toBe('97.5');
    expect(adjustWeight('97.5', 2.5)).toBe('100');
  });

  it('never drops below zero or above the set limit', () => {
    expect(adjustWeight('0', -2.5)).toBe('0');
    expect(adjustWeight('999', 2.5)).toBe('1000');
  });

  it('supports the active-session quick add steps', () => {
    expect(QUICK_WEIGHT_ADDS).toEqual([2.5, 5, 10]);
    expect(adjustWeight('', 10)).toBe('10');
    expect(adjustWeight('95', 5)).toBe('100');
  });
});

describe('quick rep presets', () => {
  it('includes 5, 6, 8, 10, and 12 reps', () => {
    expect(REP_PRESETS).toEqual([5, 6, 8, 10, 12]);
  });
});

describe('previousSetForSet', () => {
  it('copies both weight and reps from the previous set', () => {
    const draft = buildDraft();
    draft.exercises[0].sets[0].reps = '8';
    const setId = draft.exercises[0].sets[1].id;
    expect(previousSetForSet(draft, draft.exercises[0].id, setId)).toEqual({
      weightKg: '95',
      reps: '8',
    });
  });

  it('combines the nearest weight and reps when one field is missing', () => {
    const draft = buildDraft();
    const setId = draft.exercises[0].sets[1].id;
    expect(previousSetForSet(draft, draft.exercises[0].id, setId)).toEqual({
      weightKg: '95',
      reps: '5',
    });
  });

  it('falls back to the previous exercise when the current set is first', () => {
    const draft = buildDraft();
    draft.exercises[1].sets[0].reps = '8';
    const setId = draft.exercises[1].sets[0].id;
    expect(previousSetForSet(draft, draft.exercises[1].id, setId)).toEqual({
      weightKg: '95',
      reps: '5',
    });
  });

  it('returns null when there is no previous filled set', () => {
    const draft = buildDraft();
    const setId = draft.exercises[0].sets[0].id;
    expect(previousSetForSet(draft, draft.exercises[0].id, setId)).toBeNull();
  });
});

describe('previousWeightForSet', () => {
  it('uses the previous set of the same exercise', () => {
    const draft = buildDraft();
    const setId = draft.exercises[0].sets[1].id;
    expect(previousWeightForSet(draft, draft.exercises[0].id, setId)).toBe('95');
  });

  it('falls back to the last set of the previous exercise', () => {
    const draft = buildDraft();
    const setId = draft.exercises[1].sets[0].id;
    expect(previousWeightForSet(draft, draft.exercises[1].id, setId)).toBe('95');
  });

  it('returns null when no earlier weight exists', () => {
    const draft = buildDraft();
    const setId = draft.exercises[0].sets[0].id;
    expect(previousWeightForSet(draft, draft.exercises[0].id, setId)).toBeNull();
  });
});

describe('playerProgress', () => {
  it('counts completed sets across exercises', () => {
    const draft = buildDraft();
    const progress = playerProgress(draft, 0);
    expect(progress.exerciseCount).toBe(2);
    expect(progress.completedSets).toBe(1);
    expect(progress.totalSets).toBe(3);
    expect(progress.ratio).toBeCloseTo(1 / 3);
  });

  it('clamps the exercise index', () => {
    const draft = buildDraft();
    expect(playerProgress(draft, 9).exerciseIndex).toBe(1);
    expect(playerProgress(draft, -4).exerciseIndex).toBe(0);
  });
});

describe('lastWeightOfExercise', () => {
  it('returns the last filled weight of the exercise', () => {
    const draft = buildDraft();
    expect(lastWeightOfExercise(draft, draft.exercises[0].id)).toBe('95');
    expect(lastWeightOfExercise(draft, draft.exercises[1].id)).toBe('');
  });
});

describe('rest timer', () => {
  const now = Date.parse('2026-12-15T10:00:00.000Z');

  it('defaults to 90 seconds', () => {
    expect(REST_SECONDS).toBe(90);
    expect(REST_STEP_SECONDS).toBe(15);
    const rest = startRestState(now);
    expect(rest.total).toBe(90);
    expect(restSecondsRemaining(rest, now)).toBe(90);
  });

  it('adds 15 seconds to remaining time and total', () => {
    const rest = extendRestState(startRestState(now));
    expect(rest.total).toBe(105);
    expect(restSecondsRemaining(rest, now)).toBe(105);
  });

  it('subtracts 15 seconds and never drops below zero', () => {
    const rest = startRestState(now);
    const shorter = subtractRestState(rest);
    expect(shorter.total).toBe(75);
    expect(restSecondsRemaining(shorter, now)).toBe(75);

    const nearlyDone = { endsAt: now + 5_000, total: 90 };
    expect(restSecondsRemaining(subtractRestState(nearlyDone), now)).toBe(0);
  });

  it('rounds remaining seconds up', () => {
    expect(restSecondsRemaining({ endsAt: now + 1_001, total: 90 }, now)).toBe(2);
    expect(restSecondsRemaining({ endsAt: now - 1, total: 90 }, now)).toBe(0);
  });
});

describe('session timer', () => {
  const now = new Date('2026-12-15T10:00:00.000Z');

  it('starts the clock when the draft has no start time', () => {
    const draft = createWorkoutDraft({ localDate: '2026-12-15', now });
    expect(sessionStartedAt(draft, now)).toBe(now.toISOString());
  });

  it('keeps a recent start time', () => {
    const started = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
    const draft = { ...createWorkoutDraft({ localDate: '2026-12-15', now }), startedAt: started };
    expect(sessionStartedAt(draft, now)).toBe(started);
  });

  it('restarts a stale session clock', () => {
    const stale = new Date(now.getTime() - (MAX_SESSION_SECONDS + 60) * 1000).toISOString();
    const draft = { ...createWorkoutDraft({ localDate: '2026-12-15', now }), startedAt: stale };
    expect(sessionStartedAt(draft, now)).toBe(now.toISOString());
  });

  it('computes elapsed seconds and clamps the result', () => {
    const started = new Date(now.getTime() - 75 * 1000).toISOString();
    expect(workoutElapsedSeconds(started, now)).toBe(75);
    expect(workoutElapsedSeconds(null, now)).toBe(0);
    expect(workoutElapsedSeconds(new Date(now.getTime() + 60_000).toISOString(), now)).toBe(0);

    const ancient = new Date(now.getTime() - 48 * 3600 * 1000).toISOString();
    expect(workoutElapsedSeconds(ancient, now)).toBe(MAX_SESSION_SECONDS);
  });
});
