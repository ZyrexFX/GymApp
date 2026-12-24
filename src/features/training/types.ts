import type { Database } from '@/shared/supabase/database.types';

export type ExerciseRow = Database['public']['Tables']['exercises']['Row'];
export type WorkoutSessionRow = Database['public']['Tables']['workout_sessions']['Row'];
export type WorkoutSetRow = Database['public']['Tables']['workout_sets']['Row'];

export type LiftKey = 'squat' | 'bench' | 'deadlift';

/** Ringkasan exercise yang ikut disimpan di draft agar tetap terbaca saat offline. */
export type WorkoutExerciseInfo = {
  id: string;
  slug: string;
  nameEn: string;
  nameId: string;
  liftKey: LiftKey | null;
  /** URL GIF demo gerakan dari katalog. Boleh kosong untuk data lama. */
  gifUrl?: string | null;
  /** Deskripsi singkat cara melakukan gerakan (dwibahasa). */
  descriptionEn?: string | null;
  descriptionId?: string | null;
  /** Otot target dan alat dari detail ExerciseDB. */
  targetMuscles?: string[] | null;
  equipments?: string[] | null;
};

/** Jenis set: pemanasan, kerja biasa, atau sampai gagal. */
export type SetType = 'warmup' | 'working' | 'failure';

export const SET_TYPES: SetType[] = ['warmup', 'working', 'failure'];

export function isSetType(value: unknown): value is SetType {
  return value === 'warmup' || value === 'working' || value === 'failure';
}

/** Data lama belum punya tipe set; anggap sebagai set kerja. */
export function normalizeSetType(value: unknown): SetType {
  return isSetType(value) ? value : 'working';
}

export type WorkoutSetInput = {
  exercise_id: string;
  weight_kg: number;
  reps: number;
  completed: boolean;
  set_type?: SetType;
};

export type WorkoutSetDraft = {
  id: string;
  weightKg: string;
  reps: string;
  completed: boolean;
  setType?: SetType;
};

export type WorkoutExerciseDraft = {
  id: string;
  exercise: WorkoutExerciseInfo;
  sets: WorkoutSetDraft[];
};

export type WorkoutDraft = {
  version: 1;
  id: string;
  name: string;
  notes: string;
  localDate: string;
  performedAt: string;
  recordedAt: string;
  /** Waktu mulai sesi di player, dipakai untuk timer total latihan. */
  startedAt?: string | null;
  exercises: WorkoutExerciseDraft[];
  updatedAt: string;
};

export type SavedWorkoutSet = {
  id: string;
  exerciseId: string;
  position: number;
  weightKg: number;
  reps: number;
  completed: boolean;
  setType?: SetType;
  exercise: WorkoutExerciseInfo;
};

export type SavedWorkout = {
  id: string;
  name: string;
  notes: string | null;
  localDate: string;
  performedAt: string;
  recordedAt: string;
  updatedAt: string;
  sets: SavedWorkoutSet[];
};

/** Template latihan yang disimpan di perangkat. */
export type WorkoutPresetSet = {
  weightKg: string;
  reps: string;
  setType?: SetType;
};

export type WorkoutPresetExercise = {
  exercise: WorkoutExerciseInfo;
  sets: WorkoutPresetSet[];
};

export type WorkoutPreset = {
  id: string;
  name: string;
  exercises: WorkoutPresetExercise[];
  updatedAt: string;
};

export type CardioType = 'walk' | 'run' | 'cycle' | 'swim' | 'row' | 'other';

export const CARDIO_TYPES: CardioType[] = ['walk', 'run', 'cycle', 'swim', 'row', 'other'];

/** Satu catatan cardio milik pengguna. Jarak dalam km boleh kosong. */
export type SavedCardio = {
  id: string;
  type: CardioType;
  minutes: number;
  distanceKm: number | null;
  localDate: string;
  performedAt: string;
  recordedAt: string;
  updatedAt: string;
};

export type CardioInput = {
  type: CardioType;
  minutes: number;
  distanceKm: number | null;
  localDate: string;
  performedAt: string;
  recordedAt: string;
};
