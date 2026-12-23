import { describe, expect, it } from 'vitest';

import type { ExerciseRow } from '../types';
import {
  availableExerciseMuscleKeys,
  exerciseDescription,
  exerciseDetailKey,
  exerciseRowToInfo,
  filterExerciseCatalog,
} from './exercise';

function exerciseRow(patch: Partial<ExerciseRow> = {}): ExerciseRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'back_squat',
    name_en: 'Back squat',
    name_id: 'Back squat',
    lift_key: 'squat',
    category: 'legs',
    is_compound: true,
    gif_url: 'https://static.exercisedb.dev/media/qXTaZnJ.gif',
    description_en: 'Squat with the bar on your upper back.',
    description_id: 'Squat dengan barbel di punggung atas.',
    target_muscles: ['glutes'],
    equipments: ['barbell'],
    created_at: '2026-12-16T00:00:00.000Z',
    ...patch,
  };
}

describe('exerciseRowToInfo', () => {
  it('copies the bilingual details and media fields from the catalog row', () => {
    const info = exerciseRowToInfo(exerciseRow());

    expect(info).toMatchObject({
      id: '11111111-1111-4111-8111-111111111111',
      slug: 'back_squat',
      liftKey: 'squat',
      gifUrl: 'https://static.exercisedb.dev/media/qXTaZnJ.gif',
      descriptionEn: 'Squat with the bar on your upper back.',
      descriptionId: 'Squat dengan barbel di punggung atas.',
      targetMuscles: ['glutes'],
      equipments: ['barbell'],
    });
  });

  it('normalizes empty catalog fields to null or empty arrays', () => {
    const info = exerciseRowToInfo(
      exerciseRow({
        gif_url: '',
        description_en: '',
        description_id: null,
        target_muscles: [],
        equipments: [],
      }),
    );

    expect(info.gifUrl).toBeNull();
    expect(info.descriptionEn).toBeNull();
    expect(info.descriptionId).toBeNull();
    expect(info.targetMuscles).toEqual([]);
    expect(info.equipments).toEqual([]);
  });
});

describe('exerciseDetailKey', () => {
  it('maps catalog muscle and equipment aliases to stable translation keys', () => {
    expect(exerciseDetailKey('Latissimus Dorsi')).toBe('latissimus');
    expect(exerciseDetailKey('upper back')).toBe('upper_back');
    expect(exerciseDetailKey('cardiovascular system')).toBe('cardiovascular');
    expect(exerciseDetailKey('leverage machine')).toBe('leverage_machine');
    expect(exerciseDetailKey('ab wheel')).toBe('ab_wheel');
    expect(exerciseDetailKey('EZ bar')).toBe('ez_bar');
    expect(exerciseDetailKey('erector spinae')).toBe('erector_spinae');
    expect(exerciseDetailKey('trap bar')).toBe('trap_bar');
  });

  it('slugifies values without a known alias', () => {
    expect(exerciseDetailKey('Rear Deltoids')).toBe('rear_deltoids');
    expect(exerciseDetailKey('  sled machine  ')).toBe('sled_machine');
  });
});

describe('availableExerciseMuscleKeys', () => {
  it('returns unique normalized muscle keys from the catalog', () => {
    const rows = [
      exerciseRow({ target_muscles: ['glutes', 'upper back'] }),
      exerciseRow({ target_muscles: ['glutes', 'latissimus dorsi'] }),
      exerciseRow({ target_muscles: [] }),
    ];

    expect(availableExerciseMuscleKeys(rows)).toEqual(['glutes', 'latissimus', 'upper_back']);
  });
});

describe('filterExerciseCatalog', () => {
  const rows = [
    exerciseRow({
      id: '1',
      slug: 'back_squat',
      name_en: 'Back squat',
      name_id: 'Back squat',
      target_muscles: ['glutes'],
    }),
    exerciseRow({
      id: '2',
      slug: 'bench_press',
      name_en: 'Bench press',
      name_id: 'Bench press',
      target_muscles: ['pectorals'],
    }),
    exerciseRow({
      id: '3',
      slug: 'pull_up',
      name_en: 'Pull-up',
      name_id: 'Pull-up',
      target_muscles: ['latissimus dorsi'],
    }),
    exerciseRow({
      id: '4',
      slug: 'dumbbell_fly',
      name_en: 'Dumbbell fly',
      name_id: 'Dumbbell fly',
      target_muscles: ['pectorals', 'deltoids'],
    }),
  ];

  it('filters by normalized target muscle alias', () => {
    expect(
      filterExerciseCatalog(rows, { muscleKeys: ['pectorals'] }).map((row) => row.slug),
    ).toEqual(['bench_press', 'dumbbell_fly']);
    expect(
      filterExerciseCatalog(rows, { muscleKeys: ['latissimus'] }).map((row) => row.slug),
    ).toEqual(['pull_up']);
  });

  it('unions multiple selected muscle filters and ignores duplicate matches', () => {
    expect(
      filterExerciseCatalog(rows, { muscleKeys: ['latissimus', 'glutes'] }).map((row) => row.slug),
    ).toEqual(['back_squat', 'pull_up']);
    expect(
      filterExerciseCatalog(rows, { muscleKeys: ['pectorals', 'deltoids'] }).map((row) => row.slug),
    ).toEqual(['bench_press', 'dumbbell_fly']);
    expect(
      filterExerciseCatalog(rows, {
        muscleKeys: ['latissimus dorsi', '  ', 'pectorals'],
      }).map((row) => row.slug),
    ).toEqual(['bench_press', 'pull_up', 'dumbbell_fly']);
  });

  it('combines name search with multiple target muscle filters', () => {
    expect(
      filterExerciseCatalog(rows, {
        search: 'dumbbell',
        muscleKeys: ['pectorals', 'deltoids'],
      }).map((row) => row.slug),
    ).toEqual(['dumbbell_fly']);
    expect(
      filterExerciseCatalog(rows, { search: 'squat', muscleKeys: ['pectorals', 'deltoids'] }),
    ).toEqual([]);
    expect(
      filterExerciseCatalog(rows, { search: 'pull', muscleKeys: ['latissimus'] }).map(
        (row) => row.slug,
      ),
    ).toEqual(['pull_up']);
  });

  it('keeps every exercise when the search and muscle filters are empty', () => {
    expect(filterExerciseCatalog(rows)).toHaveLength(4);
    expect(filterExerciseCatalog(rows, { search: '  ', muscleKeys: [] })).toHaveLength(4);
    expect(filterExerciseCatalog(rows, { muscleKeys: ['  '] })).toHaveLength(4);
  });

  it('still accepts the legacy single muscleKey filter', () => {
    expect(filterExerciseCatalog(rows, { muscleKey: 'pectorals' }).map((row) => row.slug)).toEqual([
      'bench_press',
      'dumbbell_fly',
    ]);
    expect(filterExerciseCatalog(rows, { search: '  ', muscleKey: null })).toHaveLength(4);
  });
});

describe('exerciseDescription', () => {
  it('prefers the active locale and falls back to the other language', () => {
    expect(exerciseDescription(exerciseRowToInfo(exerciseRow()), 'en')).toBe(
      'Squat with the bar on your upper back.',
    );
    expect(exerciseDescription(exerciseRowToInfo(exerciseRow()), 'id')).toBe(
      'Squat dengan barbel di punggung atas.',
    );
    expect(
      exerciseDescription(exerciseRowToInfo(exerciseRow({ description_id: null })), 'id'),
    ).toBe('Squat with the bar on your upper back.');
    expect(
      exerciseDescription(exerciseRowToInfo(exerciseRow({ description_en: null })), 'en'),
    ).toBe('Squat dengan barbel di punggung atas.');
  });

  it('returns an empty string when the catalog has no description', () => {
    expect(
      exerciseDescription(
        exerciseRowToInfo(exerciseRow({ description_en: null, description_id: null })),
        'id',
      ),
    ).toBe('');
  });
});
