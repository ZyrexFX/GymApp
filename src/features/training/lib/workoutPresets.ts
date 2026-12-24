import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  isSetType,
  normalizeSetType,
  type WorkoutDraft,
  type WorkoutPreset,
  type WorkoutPresetExercise,
  type WorkoutPresetSet,
} from '../types';
import { createExerciseDraft, createId, createSetDraft } from './workoutDraft';

const PRESET_PREFIX = 'gymapp.workout.presets.';

function presetKey(userId: string | null): string {
  return `${PRESET_PREFIX}${userId ?? 'anonymous'}`;
}

function isPresetSet(value: unknown): value is WorkoutPresetSet {
  if (typeof value !== 'object' || value === null) return false;
  const set = value as Partial<WorkoutPresetSet>;
  return (
    typeof set.weightKg === 'string' &&
    typeof set.reps === 'string' &&
    (set.setType === undefined || isSetType(set.setType))
  );
}

function isPresetExercise(value: unknown): value is WorkoutPresetExercise {
  if (typeof value !== 'object' || value === null) return false;
  const block = value as Partial<WorkoutPresetExercise>;
  if (typeof block.exercise !== 'object' || block.exercise === null) return false;
  const exercise = block.exercise as Record<string, unknown>;
  return (
    typeof exercise.id === 'string' &&
    typeof exercise.slug === 'string' &&
    typeof exercise.nameEn === 'string' &&
    typeof exercise.nameId === 'string' &&
    Array.isArray(block.sets) &&
    block.sets.every(isPresetSet)
  );
}

export function isWorkoutPreset(value: unknown): value is WorkoutPreset {
  if (typeof value !== 'object' || value === null) return false;
  const preset = value as Partial<WorkoutPreset>;
  return (
    typeof preset.id === 'string' &&
    typeof preset.name === 'string' &&
    typeof preset.updatedAt === 'string' &&
    Array.isArray(preset.exercises) &&
    preset.exercises.every(isPresetExercise)
  );
}

function parsePresets(raw: string | null): WorkoutPreset[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isWorkoutPreset);
  } catch {
    return [];
  }
}

export async function listWorkoutPresets(userId: string | null): Promise<WorkoutPreset[]> {
  const raw = await AsyncStorage.getItem(presetKey(userId));
  return parsePresets(raw).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export async function writeWorkoutPresets(
  userId: string | null,
  presets: WorkoutPreset[],
): Promise<void> {
  await AsyncStorage.setItem(presetKey(userId), JSON.stringify(presets));
}

export function presetFromExercises(
  exercises: WorkoutPresetExercise[],
  name: string,
  now = new Date(),
): WorkoutPreset {
  return {
    id: createId(),
    name: name.trim() || 'Preset',
    updatedAt: now.toISOString(),
    exercises: exercises.map((block) => ({
      exercise: block.exercise,
      sets: block.sets.map((set) => ({
        weightKg: set.weightKg,
        reps: set.reps,
        setType: normalizeSetType(set.setType),
      })),
    })),
  };
}

export function presetFromDraft(
  draft: WorkoutDraft,
  name: string,
  now = new Date(),
): WorkoutPreset {
  return presetFromExercises(
    draft.exercises.map((block) => ({
      exercise: block.exercise,
      sets: block.sets.map((set) => ({
        weightKg: set.weightKg,
        reps: set.reps,
        setType: normalizeSetType(set.setType),
      })),
    })),
    name,
    now,
  );
}

/** Terapkan preset ke draft: latihan diganti, set baru mulai belum selesai. */
export function applyPresetToDraft(
  draft: WorkoutDraft,
  preset: WorkoutPreset,
  now = new Date(),
): WorkoutDraft {
  return {
    ...draft,
    name: draft.name.trim() ? draft.name : preset.name,
    exercises: preset.exercises.map((block) =>
      createExerciseDraft(
        block.exercise,
        block.sets.length > 0
          ? block.sets.map((set) =>
              createSetDraft({
                weightKg: set.weightKg,
                reps: set.reps,
                setType: normalizeSetType(set.setType),
              }),
            )
          : [createSetDraft()],
      ),
    ),
    updatedAt: now.toISOString(),
  };
}

export function summaryOfPreset(preset: WorkoutPreset): {
  exerciseCount: number;
  setCount: number;
} {
  let setCount = 0;
  for (const block of preset.exercises) setCount += block.sets.length;
  return { exerciseCount: preset.exercises.length, setCount };
}

export function duplicatePreset(preset: WorkoutPreset, now = new Date()): WorkoutPreset {
  return {
    ...preset,
    id: createId(),
    name: `${preset.name} (copy)`,
    updatedAt: now.toISOString(),
  };
}
