import { describe, expect, it } from 'vitest';

import type { ExerciseRow } from '../types';
import { exerciseDescription, exerciseRowToInfo } from './exercise';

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
