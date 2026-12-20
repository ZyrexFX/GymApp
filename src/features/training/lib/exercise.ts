import type { Locale } from '@/shared/i18n/types';
import type { ExerciseRow, LiftKey, WorkoutExerciseInfo } from '../types';

const DETAIL_KEY_ALIASES: Record<string, string> = {
  'cardiovascular system': 'cardiovascular',
  'latissimus dorsi': 'latissimus',
  'upper back': 'upper_back',
  'ab wheel': 'ab_wheel',
  'leverage machine': 'leverage_machine',
  'sled machine': 'sled_machine',
};

/** Ubah nama otot/alat dari katalog menjadi key terjemahan yang stabil. */
export function exerciseDetailKey(value: string): string {
  const normalized = value.trim().toLowerCase();
  return DETAIL_KEY_ALIASES[normalized] ?? normalized.replace(/[^a-z0-9]+/g, '_');
}

export type ExerciseCatalogFilter = {
  search?: string;
  muscleKey?: string | null;
  muscleKeys?: string[];
};

/** Daftar grup otot target unik yang tersedia di katalog exercise. */
export function availableExerciseMuscleKeys(
  exercises: Pick<ExerciseRow, 'target_muscles'>[],
): string[] {
  const keys = new Set<string>();
  for (const exercise of exercises) {
    for (const muscle of exercise.target_muscles ?? []) {
      const key = exerciseDetailKey(muscle);
      if (key) keys.add(key);
    }
  }
  return Array.from(keys).sort();
}

/** Filter katalog berdasarkan nama (EN/ID/slug) dan satu atau beberapa grup otot target. */
export function filterExerciseCatalog(
  exercises: ExerciseRow[],
  filter: ExerciseCatalogFilter = {},
): ExerciseRow[] {
  const query = filter.search?.trim().toLowerCase() ?? '';
  const selectedMuscles = new Set<string>();
  for (const value of [
    ...(filter.muscleKeys ?? []),
    ...(filter.muscleKey ? [filter.muscleKey] : []),
  ]) {
    const key = exerciseDetailKey(value);
    if (key) selectedMuscles.add(key);
  }

  return exercises.filter((exercise) => {
    if (
      selectedMuscles.size > 0 &&
      !(exercise.target_muscles ?? []).some((muscle) =>
        selectedMuscles.has(exerciseDetailKey(muscle)),
      )
    ) {
      return false;
    }
    if (!query) return true;

    const haystack = `${exercise.name_en} ${exercise.name_id} ${exercise.slug}`.toLowerCase();
    return haystack.includes(query);
  });
}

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
