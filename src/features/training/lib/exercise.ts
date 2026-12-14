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
  };
}

export function exerciseDisplayName(
  exercise: Pick<WorkoutExerciseInfo, 'nameEn' | 'nameId'>,
  locale: Locale,
): string {
  return locale === 'id' ? exercise.nameId : exercise.nameEn;
}
