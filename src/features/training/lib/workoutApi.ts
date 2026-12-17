import { supabase } from '@/shared/supabase/client';
import type { Json } from '@/shared/supabase/database.types';
import type {
  ExerciseRow,
  LiftKey,
  SavedWorkout,
  SavedWorkoutSet,
  WorkoutDraft,
  WorkoutExerciseInfo,
  WorkoutSessionRow,
} from '../types';
import { validateWorkoutDraft } from './workoutDraft';

type RawSet = {
  id: string;
  session_id: string;
  exercise_id: string;
  position: number;
  weight_kg: number | string;
  reps: number | string;
  completed: boolean;
  exercises: unknown;
};

const SET_SELECT =
  'id, session_id, exercise_id, position, weight_kg, reps, completed, exercises(id, slug, name_en, name_id, lift_key, gif_url, description_en, description_id, target_muscles, equipments)';

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string') return new Error(error);
  return new Error('network_error');
}

function normalizeExercise(value: unknown): WorkoutExerciseInfo | null {
  const source = Array.isArray(value) ? value[0] : value;
  if (typeof source !== 'object' || source === null) return null;

  const row = source as Partial<ExerciseRow>;
  if (
    typeof row.id !== 'string' ||
    typeof row.slug !== 'string' ||
    typeof row.name_en !== 'string' ||
    typeof row.name_id !== 'string'
  ) {
    return null;
  }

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

function mapSets(rows: unknown): { sessionId: string; set: SavedWorkoutSet }[] {
  if (!Array.isArray(rows)) return [];

  const sets: { sessionId: string; set: SavedWorkoutSet }[] = [];
  for (const entry of rows as RawSet[]) {
    const exercise = normalizeExercise(entry.exercises);
    if (!exercise) continue;

    sets.push({
      sessionId: entry.session_id,
      set: {
        id: entry.id,
        exerciseId: entry.exercise_id,
        position: entry.position,
        weightKg: Number(entry.weight_kg),
        reps: Number(entry.reps),
        completed: entry.completed,
        exercise,
      },
    });
  }

  return sets.sort((left, right) => left.set.position - right.set.position);
}

function mapWorkout(session: WorkoutSessionRow, sets: SavedWorkoutSet[]): SavedWorkout {
  return {
    id: session.id,
    name: session.name,
    notes: session.notes,
    localDate: session.local_date,
    performedAt: session.performed_at,
    recordedAt: session.recorded_at,
    updatedAt: session.updated_at,
    sets,
  };
}

export async function listWorkouts(
  limit = 20,
): Promise<{ workouts: SavedWorkout[]; error: Error | null }> {
  if (!supabase) return { workouts: [], error: new Error('not_configured') };

  try {
    const { data: sessionRows, error: sessionError } = await supabase
      .from('workout_sessions')
      .select('*')
      .order('performed_at', { ascending: false })
      .limit(limit);

    if (sessionError) {
      return { workouts: [], error: new Error(sessionError.message) };
    }

    const sessions = (sessionRows ?? []) as WorkoutSessionRow[];
    if (sessions.length === 0) return { workouts: [], error: null };

    const { data: setRows, error: setError } = await supabase
      .from('workout_sets')
      .select(SET_SELECT)
      .in(
        'session_id',
        sessions.map((session) => session.id),
      )
      .order('position', { ascending: true });

    if (setError) {
      return { workouts: [], error: new Error(setError.message) };
    }

    const allSets = mapSets(setRows);

    return {
      workouts: sessions.map((session) =>
        mapWorkout(
          session,
          allSets
            .filter((entry) => entry.sessionId === session.id)
            .map((entry) => entry.set),
        ),
      ),
      error: null,
    };
  } catch (error) {
    return { workouts: [], error: toError(error) };
  }
}

export async function getWorkout(
  id: string,
): Promise<{ workout: SavedWorkout | null; error: Error | null }> {
  if (!supabase) return { workout: null, error: new Error('not_configured') };

  try {
    const { data: session, error: sessionError } = await supabase
      .from('workout_sessions')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (sessionError) return { workout: null, error: new Error(sessionError.message) };
    if (!session) return { workout: null, error: null };

    const { data: setRows, error: setError } = await supabase
      .from('workout_sets')
      .select(SET_SELECT)
      .eq('session_id', id)
      .order('position', { ascending: true });

    if (setError) return { workout: null, error: new Error(setError.message) };

    return {
      workout: mapWorkout(
        session as WorkoutSessionRow,
        mapSets(setRows).map((entry) => entry.set),
      ),
      error: null,
    };
  } catch (error) {
    return { workout: null, error: toError(error) };
  }
}

export async function pushWorkoutDraft(
  draft: WorkoutDraft,
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('not_configured') };

  const validation = validateWorkoutDraft(draft);
  if (validation.error) return { error: new Error(`invalid_draft:${validation.error.code}`) };

  try {
    const { error } = await supabase.rpc('save_workout_session', {
      p_session_id: draft.id,
      p_name: draft.name.trim() || 'Workout',
      p_notes: draft.notes,
      p_local_date: draft.localDate,
      p_performed_at: draft.performedAt,
      p_recorded_at: draft.recordedAt,
      p_sets: validation.sets as unknown as Json,
    });

    return { error: error ? new Error(error.message) : null };
  } catch (error) {
    return { error: toError(error) };
  }
}

export async function deleteWorkout(
  id: string,
  timing: { localDate: string; recordedAt: string },
): Promise<{ error: Error | null }> {
  if (!supabase) return { error: new Error('not_configured') };

  try {
    const { error } = await supabase.rpc('delete_workout_session', {
      p_session_id: id,
      p_local_date: timing.localDate,
      p_recorded_at: timing.recordedAt,
    });

    return { error: error ? new Error(error.message) : null };
  } catch (error) {
    return { error: toError(error) };
  }
}

export function isSessionNotFound(error: Error | null): boolean {
  return Boolean(error && error.message.includes('session_not_found'));
}
