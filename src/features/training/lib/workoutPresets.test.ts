import { describe, expect, it } from 'vitest';

import type { WorkoutExerciseInfo } from '../types';
import { createExerciseDraft, createSetDraft, createWorkoutDraft } from './workoutDraft';
import { applyPresetToDraft, presetFromDraft, presetFromExercises } from './workoutPresets';

const bench: WorkoutExerciseInfo = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'bench_press',
  nameEn: 'Bench press',
  nameId: 'Bench press',
  liftKey: 'bench',
};

describe('workout presets set types', () => {
  it('keeps set types when creating a preset from a draft', () => {
    const draft = {
      ...createWorkoutDraft({
        localDate: '2026-12-14',
        now: new Date('2026-12-14T08:00:00Z'),
      }),
      exercises: [
        createExerciseDraft(bench, [
          createSetDraft({ weightKg: '60', reps: '5', setType: 'warmup' }),
          createSetDraft({ weightKg: '80', reps: '5', setType: 'failure' }),
        ]),
      ],
    };

    const preset = presetFromDraft(draft, 'Push day');

    expect(preset.exercises[0].sets.map((set) => set.setType)).toEqual(['warmup', 'failure']);
  });

  it('defaults legacy preset sets without a type to working sets', () => {
    const preset = presetFromExercises(
      [
        {
          exercise: bench,
          sets: [{ weightKg: '80', reps: '5' }],
        },
      ],
      'Push day',
    );

    expect(preset.exercises[0].sets[0].setType).toBe('working');
  });

  it('restores set types as unfinished sets when a preset is applied', () => {
    const draft = createWorkoutDraft({
      localDate: '2026-12-14',
      now: new Date('2026-12-14T08:00:00Z'),
    });
    const preset = presetFromExercises(
      [
        {
          exercise: bench,
          sets: [
            { weightKg: '60', reps: '5', setType: 'warmup' },
            { weightKg: '80', reps: '5', setType: 'working' },
          ],
        },
      ],
      'Push day',
    );

    const applied = applyPresetToDraft(draft, preset);

    expect(applied.exercises[0].sets.map((set) => set.setType)).toEqual(['warmup', 'working']);
    expect(applied.exercises[0].sets.every((set) => !set.completed)).toBe(true);
  });
});
