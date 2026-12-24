import { parseDecimalInput } from '@/shared/lib/number';
import {
  isSetType,
  normalizeSetType,
  type SavedWorkout,
  type SetType,
  type WorkoutDraft,
  type WorkoutExerciseDraft,
  type WorkoutExerciseInfo,
  type WorkoutSetDraft,
  type WorkoutSetInput,
} from '../types';

export const WORKOUT_DRAFT_VERSION = 1;

export type WorkoutValidationError =
  | { code: 'no_exercises' }
  | { code: 'no_sets'; exerciseDraftId: string }
  | { code: 'invalid_weight'; setDraftId: string }
  | { code: 'invalid_reps'; setDraftId: string };

export type WorkoutValidationResult =
  { sets: WorkoutSetInput[]; error: null } | { sets: null; error: WorkoutValidationError };

const HEX = '0123456789abcdef';

/** UUID v4 ramah Hermes tanpa menambah dependensi. */
export function createId(): string {
  const bytes = new Uint8Array(16);
  const cryptoApi = (
    globalThis as {
      crypto?: { getRandomValues?: (array: Uint8Array) => Uint8Array };
    }
  ).crypto;

  if (cryptoApi?.getRandomValues) {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  let hex = '';
  for (const byte of bytes) {
    hex += HEX[byte >> 4] + HEX[byte & 0x0f];
  }

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createSetDraft(patch: Partial<WorkoutSetDraft> = {}): WorkoutSetDraft {
  return {
    id: patch.id ?? createId(),
    weightKg: patch.weightKg ?? '',
    reps: patch.reps ?? '',
    completed: patch.completed ?? false,
    setType: normalizeSetType(patch.setType),
  };
}

export function createExerciseDraft(
  exercise: WorkoutExerciseInfo,
  sets: WorkoutSetDraft[] = [createSetDraft()],
): WorkoutExerciseDraft {
  return {
    id: createId(),
    exercise,
    sets,
  };
}

export function createWorkoutDraft({
  id,
  localDate,
  now = new Date(),
}: {
  id?: string;
  localDate: string;
  now?: Date;
}): WorkoutDraft {
  const timestamp = now.toISOString();

  return {
    version: WORKOUT_DRAFT_VERSION,
    id: id ?? createId(),
    name: '',
    notes: '',
    localDate,
    performedAt: timestamp,
    recordedAt: timestamp,
    startedAt: null,
    exercises: [],
    updatedAt: timestamp,
  };
}

export function touchWorkoutDraft(draft: WorkoutDraft, now = new Date()): WorkoutDraft {
  return { ...draft, updatedAt: now.toISOString() };
}

export function parseSetWeight(value: string): number | null {
  const parsed = parseDecimalInput(value);
  if (parsed === null || parsed < 0 || parsed > 1000) return null;
  return parsed;
}

export function parseSetReps(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (parsed < 1 || parsed > 100) return null;
  return parsed;
}

export function validateWorkoutDraft(draft: WorkoutDraft): WorkoutValidationResult {
  if (draft.exercises.length === 0) {
    return { sets: null, error: { code: 'no_exercises' } };
  }

  const sets: WorkoutSetInput[] = [];

  for (const exercise of draft.exercises) {
    if (exercise.sets.length === 0) {
      return { sets: null, error: { code: 'no_sets', exerciseDraftId: exercise.id } };
    }

    for (const set of exercise.sets) {
      const weight = parseSetWeight(set.weightKg);
      if (weight === null) {
        return { sets: null, error: { code: 'invalid_weight', setDraftId: set.id } };
      }

      const reps = parseSetReps(set.reps);
      if (reps === null) {
        return { sets: null, error: { code: 'invalid_reps', setDraftId: set.id } };
      }

      sets.push({
        exercise_id: exercise.exercise.id,
        weight_kg: weight,
        reps,
        completed: set.completed,
        set_type: normalizeSetType(set.setType),
      });
    }
  }

  return { sets, error: null };
}

export function summaryOfDraft(draft: WorkoutDraft): {
  exerciseCount: number;
  setCount: number;
  completedCount: number;
  volumeKg: number;
} {
  let setCount = 0;
  let completedCount = 0;
  let volumeKg = 0;

  for (const exercise of draft.exercises) {
    for (const set of exercise.sets) {
      setCount += 1;
      if (set.completed) completedCount += 1;
      const weight = parseSetWeight(set.weightKg);
      const reps = parseSetReps(set.reps);
      if (weight !== null && reps !== null) volumeKg += weight * reps;
    }
  }

  return {
    exerciseCount: draft.exercises.length,
    setCount,
    completedCount,
    volumeKg: Math.round(volumeKg * 10) / 10,
  };
}

export function draftFromSavedWorkout(workout: SavedWorkout, now = new Date()): WorkoutDraft {
  const timestamp = now.toISOString();
  const blocks: WorkoutExerciseDraft[] = [];

  for (const set of workout.sets) {
    let block = blocks.find((item) => item.exercise.id === set.exerciseId);

    if (!block) {
      block = {
        id: createId(),
        exercise: set.exercise,
        sets: [],
      };
      blocks.push(block);
    }

    block.sets.push({
      id: set.id,
      weightKg: String(set.weightKg),
      reps: String(set.reps),
      completed: set.completed,
      setType: normalizeSetType(set.setType),
    });
  }

  return {
    version: WORKOUT_DRAFT_VERSION,
    id: workout.id,
    name: workout.name,
    notes: workout.notes ?? '',
    localDate: workout.localDate,
    performedAt: workout.performedAt,
    recordedAt: timestamp,
    exercises: blocks,
    updatedAt: timestamp,
  };
}

export function isWorkoutDraft(value: unknown): value is WorkoutDraft {
  if (typeof value !== 'object' || value === null) return false;
  const draft = value as Partial<WorkoutDraft>;

  return (
    draft.version === WORKOUT_DRAFT_VERSION &&
    typeof draft.id === 'string' &&
    draft.id.length > 0 &&
    typeof draft.name === 'string' &&
    typeof draft.notes === 'string' &&
    typeof draft.localDate === 'string' &&
    typeof draft.performedAt === 'string' &&
    typeof draft.recordedAt === 'string' &&
    (draft.startedAt === undefined ||
      draft.startedAt === null ||
      typeof draft.startedAt === 'string') &&
    typeof draft.updatedAt === 'string' &&
    Array.isArray(draft.exercises) &&
    draft.exercises.every(isExerciseDraft)
  );
}

function isExerciseDraft(value: unknown): value is WorkoutExerciseDraft {
  if (typeof value !== 'object' || value === null) return false;
  const exercise = value as Partial<WorkoutExerciseDraft>;

  return (
    typeof exercise.id === 'string' &&
    isExerciseInfo(exercise.exercise) &&
    Array.isArray(exercise.sets) &&
    exercise.sets.every(isSetDraft)
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isExerciseInfo(value: unknown): value is WorkoutExerciseInfo {
  if (typeof value !== 'object' || value === null) return false;
  const exercise = value as Partial<WorkoutExerciseInfo>;

  return (
    typeof exercise.id === 'string' &&
    typeof exercise.slug === 'string' &&
    typeof exercise.nameEn === 'string' &&
    typeof exercise.nameId === 'string' &&
    (exercise.gifUrl === undefined ||
      exercise.gifUrl === null ||
      typeof exercise.gifUrl === 'string') &&
    (exercise.descriptionEn === undefined ||
      exercise.descriptionEn === null ||
      typeof exercise.descriptionEn === 'string') &&
    (exercise.descriptionId === undefined ||
      exercise.descriptionId === null ||
      typeof exercise.descriptionId === 'string') &&
    (exercise.targetMuscles === undefined ||
      exercise.targetMuscles === null ||
      isStringArray(exercise.targetMuscles)) &&
    (exercise.equipments === undefined ||
      exercise.equipments === null ||
      isStringArray(exercise.equipments)) &&
    (exercise.liftKey === null ||
      exercise.liftKey === 'squat' ||
      exercise.liftKey === 'bench' ||
      exercise.liftKey === 'deadlift')
  );
}

function isSetDraft(value: unknown): value is WorkoutSetDraft {
  if (typeof value !== 'object' || value === null) return false;
  const set = value as Partial<WorkoutSetDraft>;

  return (
    typeof set.id === 'string' &&
    typeof set.weightKg === 'string' &&
    typeof set.reps === 'string' &&
    typeof set.completed === 'boolean' &&
    (set.setType === undefined || isSetType(set.setType))
  );
}

/** Pindahkan satu blok exercise ke atas atau ke bawah; batas tepi tidak berubah. */
export function moveExerciseDraft(
  blocks: WorkoutExerciseDraft[],
  exerciseDraftId: string,
  direction: 'up' | 'down',
): WorkoutExerciseDraft[] {
  const index = blocks.findIndex((block) => block.id === exerciseDraftId);
  if (index < 0) return blocks;

  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= blocks.length) return blocks;

  const next = [...blocks];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function setTypeLabelKey(setType: SetType): `training.setTypes.${SetType}` {
  return `training.setTypes.${normalizeSetType(setType)}`;
}
