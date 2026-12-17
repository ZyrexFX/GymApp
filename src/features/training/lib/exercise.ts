import type { Locale } from '@/shared/i18n/types';
import type { ExerciseRow, LiftKey, WorkoutExerciseInfo } from '../types';

export function exerciseRowToInfo(row: ExerciseRow): WorkoutExerciseInfo {
  const liftKey: LiftKey | null =
    row.lift_key === 'squat' || row.lift_key === 'bench' || row.lift_key === 'deadlift'
      ? row.lift_key
      : null;

  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.name_en,
    nameId: row.name_id,
    liftKey,
    gifUrl: typeof row.gif_url === 'string' && row.gif_url.length > 0 ? row.gif_url : null,
    descriptionEn:
      typeof row.description_en === 'string' && row.description_en.length > 0
        ? row.description_en
        : null,
    descriptionId:
      typeof row.description_id === 'string' && row.description_id.length > 0
        ? row.description_id
        : null,
    targetMuscles: Array.isArray(row.target_muscles) ? row.target_muscles : [],
    equipments: Array.isArray(row.equipments) ? row.equipments : [],
  };
}

export function exerciseDescription(
  exercise: Pick<WorkoutExerciseInfo, 'descriptionEn' | 'descriptionId'>,
  locale: Locale,
): string {
  const preferred =
    locale === 'id'
      ? exercise.descriptionId || exercise.descriptionEn
      : exercise.descriptionEn || exercise.descriptionId;
  return typeof preferred === 'string' ? preferred.trim() : '';
}

export function exerciseDisplayName(
  exercise: Pick<WorkoutExerciseInfo, 'nameEn' | 'nameId'>,
  locale: Locale,
): string {
  return locale === 'id' ? exercise.nameId : exercise.nameEn;
}
