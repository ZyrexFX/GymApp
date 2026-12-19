import type { WorkoutDraft, WorkoutExerciseDraft } from '../types';
import { parseSetWeight } from './workoutDraft';

/** Kenaikan beban cepat di player. */
export const WEIGHT_STEP_KG = 2.5;

/** Tombol tambah beban cepat di sesi latihan aktif. */
export const QUICK_WEIGHT_ADDS = [2.5, 5, 10] as const;

/** Pilihan repetisi cepat di player dan sesi latihan aktif. */
export const REP_PRESETS = [5, 6, 8, 10, 12] as const;

/** Sesi lebih lama dari ini dianggap draft basi, timer dimulai ulang. */
export const MAX_SESSION_SECONDS = 12 * 60 * 60;

/** Rest timer default antar set: 1 menit 30 detik. */
export const REST_SECONDS = 90;

/** Satu ketukan tambah/kurang rest timer. */
export const REST_STEP_SECONDS = 15;

export type RestState = {
  endsAt: number;
  total: number;
};

export function startRestState(now = Date.now()): RestState {
  return { endsAt: now + REST_SECONDS * 1000, total: REST_SECONDS };
}

/** Sisa detik rest timer, dibulatkan ke atas dan tidak pernah negatif. */
export function restSecondsRemaining(rest: RestState, now = Date.now()): number {
  return Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
}

export function extendRestState(rest: RestState, step = REST_STEP_SECONDS): RestState {
  return {
    endsAt: rest.endsAt + step * 1000,
    total: rest.total + step,
  };
}

/**
 * Kurangi rest timer. Sisa waktu bisa habis; total ikut turun agar progress
 * bar tetap masuk akal dan tidak pernah di bawah satu detik.
 */
export function subtractRestState(rest: RestState, step = REST_STEP_SECONDS): RestState {
  return {
    endsAt: rest.endsAt - step * 1000,
    total: Math.max(1, rest.total - step),
  };
}

export function formatWeightInput(value: number): string {
  if (!Number.isFinite(value)) return '';
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

/**
 * Tambah atau kurangi beban dengan satu ketukan. Nilai kosong dianggap 0
 * supaya tombol +2.5 langsung memberi beban awal yang masuk akal.
 */
export function adjustWeight(value: string, delta: number = WEIGHT_STEP_KG): string {
  const current = parseSetWeight(value) ?? 0;
  const next = Math.min(1000, Math.max(0, current + delta));
  return formatWeightInput(next);
}

/**
 * Ambil beban dan repetisi dari set terdekat yang sudah terisi di exercise
 * yang sama, lalu mundur ke exercise sebelumnya. Dipakai tombol salin cepat.
 */
export function previousSetInBlocks(
  exercises: WorkoutExerciseDraft[],
  exerciseDraftId: string,
  setDraftId: string,
): { weightKg: string; reps: string } | null {
  const exerciseIndex = exercises.findIndex((block) => block.id === exerciseDraftId);
  if (exerciseIndex < 0) return null;

  const block = exercises[exerciseIndex];
  const setIndex = block.sets.findIndex((set) => set.id === setDraftId);
  if (setIndex < 0) return null;

  let weightKg: string | null = null;
  let reps: string | null = null;

  const visit = (candidate: { weightKg: string; reps: string }) => {
    if (weightKg === null && candidate.weightKg.trim() !== '') {
      weightKg = candidate.weightKg;
    }
    if (reps === null && candidate.reps.trim() !== '') {
      reps = candidate.reps;
    }
  };

  for (let index = setIndex - 1; index >= 0; index -= 1) {
    visit(block.sets[index]);
    if (weightKg !== null && reps !== null) break;
  }

  if (weightKg === null || reps === null) {
    for (let index = exerciseIndex - 1; index >= 0; index -= 1) {
      const sets = exercises[index].sets;
      for (let cursor = sets.length - 1; cursor >= 0; cursor -= 1) {
        visit(sets[cursor]);
        if (weightKg !== null && reps !== null) break;
      }
      if (weightKg !== null && reps !== null) break;
    }
  }

  if (weightKg === null && reps === null) return null;
  return { weightKg: weightKg ?? '', reps: reps ?? '' };
}

export function previousSetForSet(
  draft: WorkoutDraft,
  exerciseDraftId: string,
  setDraftId: string,
): { weightKg: string; reps: string } | null {
  return previousSetInBlocks(draft.exercises, exerciseDraftId, setDraftId);
}

export function previousWeightForSet(
  draft: WorkoutDraft,
  exerciseDraftId: string,
  setDraftId: string,
): string | null {
  const exerciseIndex = draft.exercises.findIndex((block) => block.id === exerciseDraftId);
  if (exerciseIndex < 0) return null;

  const block = draft.exercises[exerciseIndex];
  const setIndex = block.sets.findIndex((set) => set.id === setDraftId);

  for (let index = setIndex - 1; index >= 0; index -= 1) {
    if (block.sets[index].weightKg.trim() !== '') return block.sets[index].weightKg;
  }

  for (let index = exerciseIndex - 1; index >= 0; index -= 1) {
    const sets = draft.exercises[index].sets;
    for (let cursor = sets.length - 1; cursor >= 0; cursor -= 1) {
      if (sets[cursor].weightKg.trim() !== '') return sets[cursor].weightKg;
    }
  }

  return null;
}

export type PlayerProgress = {
  exerciseIndex: number;
  exerciseCount: number;
  completedSets: number;
  totalSets: number;
  ratio: number;
};

export function playerProgress(draft: WorkoutDraft, exerciseIndex: number): PlayerProgress {
  const exercises = draft.exercises;
  const totalSets = exercises.reduce((total, block) => total + block.sets.length, 0);
  const completedSets = exercises.reduce(
    (total, block) => total + block.sets.filter((set) => set.completed).length,
    0,
  );

  return {
    exerciseIndex: Math.max(0, Math.min(exercises.length - 1, exerciseIndex)),
    exerciseCount: exercises.length,
    completedSets,
    totalSets,
    ratio: totalSets === 0 ? 0 : completedSets / totalSets,
  };
}

/** Pilih beban awal untuk set baru: salinan set terakhir, atau kosong. */
export function lastWeightOfExercise(draft: WorkoutDraft, exerciseDraftId: string): string {
  const block = draft.exercises.find((exercise) => exercise.id === exerciseDraftId);
  if (!block) return '';

  for (let index = block.sets.length - 1; index >= 0; index -= 1) {
    if (block.sets[index].weightKg.trim() !== '') return block.sets[index].weightKg;
  }

  return '';
}

/**
 * Penanda mulai sesi. Draft lama atau draft yang menganggur lebih dari
 * MAX_SESSION_SECONDS dimulai ulang supaya timer tidak meledak.
 */
export function sessionStartedAt(draft: WorkoutDraft, now = new Date()): string {
  const started = draft.startedAt ? Date.parse(draft.startedAt) : Number.NaN;
  const elapsed = now.getTime() - started;

  if (Number.isFinite(started) && elapsed >= 0 && elapsed <= MAX_SESSION_SECONDS * 1000) {
    return draft.startedAt as string;
  }

  return now.toISOString();
}

/** Detik berlalu sejak sesi dimulai, dibatasi MAX_SESSION_SECONDS. */
export function workoutElapsedSeconds(
  startedAt: string | null | undefined,
  now = new Date(),
): number {
  if (!startedAt) return 0;
  const started = Date.parse(startedAt);
  if (!Number.isFinite(started)) return 0;

  const elapsed = Math.floor((now.getTime() - started) / 1000);
  if (elapsed <= 0) return 0;
  return Math.min(elapsed, MAX_SESSION_SECONDS);
}
