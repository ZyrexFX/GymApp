import { describe, expect, it } from 'vitest';

import {
  createExerciseDraft,
  createId,
  createSetDraft,
  createWorkoutDraft,
  draftFromSavedWorkout,
  isWorkoutDraft,
  moveExerciseDraft,
  parseSetReps,
  parseSetWeight,
  summaryOfDraft,
  validateWorkoutDraft,
} from '@/features/training/lib/workoutDraft';
import { isSetType, normalizeSetType } from '@/features/training/types';
import type { SavedWorkout, WorkoutDraft, WorkoutExerciseInfo } from '@/features/training/types';

const bench: WorkoutExerciseInfo = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'bench_press',
  nameEn: 'Bench press',
  nameId: 'Bench press',
  liftKey: 'bench',
};

const squat: WorkoutExerciseInfo = {
  id: '22222222-2222-4222-8222-222222222222',
  slug: 'back_squat',
  nameEn: 'Back squat',
  nameId: 'Back squat',
  liftKey: 'squat',
};

function draftWith(exercises: WorkoutDraft['exercises']): WorkoutDraft {
  return {
    ...createWorkoutDraft({ localDate: '2026-12-06', now: new Date('2026-12-06T08:00:00Z') }),
    exercises,
  };
}

describe('createId', () => {
  it('returns an RFC 4122 version 4 uuid', () => {
    expect(createId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('does not repeat', () => {
    const ids = new Set(Array.from({ length: 200 }, () => createId()));
    expect(ids.size).toBe(200);
  });
});

describe('parse inputs', () => {
  it('accepts comma and dot decimals for weight', () => {
    expect(parseSetWeight('62,5')).toBe(62.5);
    expect(parseSetWeight('62.5')).toBe(62.5);
    expect(parseSetWeight('0')).toBe(0);
  });

  it('rejects weight outside 0..1000', () => {
    expect(parseSetWeight('')).toBeNull();
    expect(parseSetWeight('-1')).toBeNull();
    expect(parseSetWeight('1000,5')).toBeNull();
  });

  it('accepts whole reps between 1 and 100', () => {
    expect(parseSetReps('1')).toBe(1);
    expect(parseSetReps('100')).toBe(100);
    expect(parseSetReps('0')).toBeNull();
    expect(parseSetReps('5,5')).toBeNull();
    expect(parseSetReps('101')).toBeNull();
  });
});

describe('validateWorkoutDraft', () => {
  it('rejects a session without exercises', () => {
    expect(validateWorkoutDraft(draftWith([])).error).toEqual({ code: 'no_exercises' });
  });

  it('rejects an exercise without sets', () => {
    const draft = draftWith([createExerciseDraft(bench, [])]);
    expect(validateWorkoutDraft(draft).error).toEqual({
      code: 'no_sets',
      exerciseDraftId: draft.exercises[0].id,
    });
  });

  it('reports invalid weight and reps by set id', () => {
    const weightSet = createSetDraft({ weightKg: 'abc', reps: '5' });
    const repsSet = createSetDraft({ weightKg: '60', reps: '0' });

    expect(
      validateWorkoutDraft(draftWith([createExerciseDraft(bench, [weightSet])])).error,
    ).toEqual({ code: 'invalid_weight', setDraftId: weightSet.id });

    expect(validateWorkoutDraft(draftWith([createExerciseDraft(bench, [repsSet])])).error).toEqual({
      code: 'invalid_reps',
      setDraftId: repsSet.id,
    });
  });

  it('flattens exercises and sets for the RPC payload', () => {
    const draft = draftWith([
      createExerciseDraft(bench, [
        createSetDraft({
          weightKg: '60',
          reps: '5',
          completed: true,
          setType: 'warmup',
        }),
        createSetDraft({ weightKg: '62,5', reps: '5', completed: false }),
      ]),
      createExerciseDraft(squat, [
        createSetDraft({
          weightKg: '100',
          reps: '3',
          completed: true,
          setType: 'failure',
        }),
      ]),
    ]);

    expect(validateWorkoutDraft(draft)).toEqual({
      error: null,
      sets: [
        {
          exercise_id: bench.id,
          weight_kg: 60,
          reps: 5,
          completed: true,
          set_type: 'warmup',
        },
        {
          exercise_id: bench.id,
          weight_kg: 62.5,
          reps: 5,
          completed: false,
          set_type: 'working',
        },
        {
          exercise_id: squat.id,
          weight_kg: 100,
          reps: 3,
          completed: true,
          set_type: 'failure',
        },
      ],
    });
  });

  it('normalizes legacy set types and rejects unknown values', () => {
    expect(createSetDraft().setType).toBe('working');
    expect(normalizeSetType(undefined)).toBe('working');
    expect(normalizeSetType('warmup')).toBe('warmup');
    expect(normalizeSetType('drop')).toBe('working');
    expect(isSetType('failure')).toBe(true);
    expect(isSetType('drop')).toBe(false);
  });
});

describe('moveExerciseDraft', () => {
  it('swaps adjacent exercise blocks and ignores edge moves', () => {
    const benchBlock = createExerciseDraft(bench);
    const squatBlock = createExerciseDraft(squat);
    const blocks = [benchBlock, squatBlock];

    expect(moveExerciseDraft(blocks, benchBlock.id, 'up')).toBe(blocks);
    expect(moveExerciseDraft(blocks, squatBlock.id, 'down')).toBe(blocks);
    expect(moveExerciseDraft(blocks, 'missing', 'down')).toBe(blocks);

    const movedDown = moveExerciseDraft(blocks, benchBlock.id, 'down');
    expect(movedDown.map((block) => block.id)).toEqual([squatBlock.id, benchBlock.id]);

    const movedUp = moveExerciseDraft(movedDown, benchBlock.id, 'up');
    expect(movedUp.map((block) => block.id)).toEqual([benchBlock.id, squatBlock.id]);
  });
});

describe('draftFromSavedWorkout', () => {
  it('groups saved sets back into exercise blocks', () => {
    const saved: SavedWorkout = {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Push day',
      notes: 'Felt strong',
      localDate: '2026-12-05',
      performedAt: '2026-12-05T10:00:00Z',
      recordedAt: '2026-12-05T10:00:00Z',
      updatedAt: '2026-12-05T10:00:00Z',
      sets: [
        {
          id: '44444444-4444-4444-8444-444444444441',
          exerciseId: bench.id,
          position: 1,
          weightKg: 60,
          reps: 5,
          completed: true,
          setType: 'warmup',
          exercise: bench,
        },
        {
          id: '44444444-4444-4444-8444-444444444442',
          exerciseId: squat.id,
          position: 2,
          weightKg: 100,
          reps: 5,
          completed: true,
          exercise: squat,
        },
        {
          id: '44444444-4444-4444-8444-444444444443',
          exerciseId: bench.id,
          position: 3,
          weightKg: 65,
          reps: 3,
          completed: false,
          exercise: bench,
        },
      ],
    };

    const draft = draftFromSavedWorkout(saved);

    expect(draft.exercises.map((block) => block.exercise.id)).toEqual([bench.id, squat.id]);
    expect(draft.exercises[0].sets.map((set) => set.weightKg)).toEqual(['60', '65']);
    expect(draft.exercises[0].sets[0].setType).toBe('warmup');
    expect(draft.exercises[0].sets[1].setType).toBe('working');
    expect(draft.exercises[0].sets[1].completed).toBe(false);
    expect(draft.notes).toBe('Felt strong');
  });
});

describe('summaryOfDraft', () => {
  it('counts completed sets and volume from valid rows', () => {
    const draft = draftWith([
      createExerciseDraft(bench, [
        createSetDraft({ weightKg: '60', reps: '5', completed: true }),
        createSetDraft({ weightKg: '', reps: '5', completed: true }),
      ]),
      createExerciseDraft(squat, [
        createSetDraft({ weightKg: '100', reps: '3', completed: false }),
      ]),
    ]);

    expect(summaryOfDraft(draft)).toEqual({
      exerciseCount: 2,
      setCount: 3,
      completedCount: 2,
      volumeKg: 600,
    });
  });
});

describe('isWorkoutDraft', () => {
  it('accepts a well-formed draft', () => {
    const draft = draftWith([createExerciseDraft(bench)]);
    expect(isWorkoutDraft(JSON.parse(JSON.stringify(draft)))).toBe(true);
  });

  it('accepts optional session start and exercise GIF fields', () => {
    const draft = {
      ...draftWith([createExerciseDraft({ ...bench, gifUrl: 'https://example.test/demo.gif' })]),
      startedAt: '2026-12-14T08:00:00.000Z',
    };
    expect(isWorkoutDraft(draft)).toBe(true);
    expect(isWorkoutDraft({ ...draft, startedAt: 123 })).toBe(false);
  });

  it('accepts legacy drafts whose sets do not have a type yet', () => {
    const draft = draftWith([createExerciseDraft(bench)]);
    const legacy = JSON.parse(JSON.stringify(draft));
    delete legacy.exercises[0].sets[0].setType;

    expect(isWorkoutDraft(legacy)).toBe(true);
    expect(
      isWorkoutDraft({
        ...legacy,
        exercises: [
          { ...legacy.exercises[0], sets: [{ ...legacy.exercises[0].sets[0], setType: 'drop' }] },
        ],
      }),
    ).toBe(false);
  });

  it('rejects corrupted or older payloads', () => {
    expect(isWorkoutDraft(null)).toBe(false);
    expect(isWorkoutDraft({ version: 0 })).toBe(false);
    expect(isWorkoutDraft({ ...draftWith([]), version: 2 })).toBe(false);
    expect(
      isWorkoutDraft({
        ...draftWith([createExerciseDraft(bench)]),
        exercises: [{ ...createExerciseDraft(bench), sets: [{ weightKg: 60 }] }],
      }),
    ).toBe(false);
  });
});

describe('createWorkoutDraft', () => {
  it('keeps an injected id and the local date', () => {
    const fixed = new Date('2026-12-06T08:30:00Z');
    const draft = createWorkoutDraft({
      id: '55555555-5555-4555-8555-555555555555',
      localDate: '2026-12-06',
      now: fixed,
    });

    expect(draft.id).toBe('55555555-5555-4555-8555-555555555555');
    expect(draft.localDate).toBe('2026-12-06');
    expect(draft.performedAt).toBe(fixed.toISOString());
    expect(draft.exercises).toEqual([]);
  });
});
