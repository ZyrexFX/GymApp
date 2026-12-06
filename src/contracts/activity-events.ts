/**
 * Kontrak 1: Dev A -> Dev B lewat public.activity_events.
 *
 * Nilai mengikuti bentuk baris database (snake_case) supaya trigger, seed,
 * dan processor Dev B memakai nama yang sama. Waktu `recorded_at` adalah waktu
 * perangkat mencatat; `created_at` diisi server saat event tiba.
 */

export type LiftName = 'squat' | 'bench' | 'deadlift';

export type LiftEntry = {
  lift: LiftName;
  weight_kg: number;
  reps: number;
};

export type ActivityEventType =
  | 'workout.saved'
  | 'workout.deleted'
  | 'cardio.saved'
  | 'cardio.deleted'
  | 'food_day.updated'
  | 'weight.logged'
  | 'reaction.given';

export type ActivityEventPayloads = {
  'workout.saved': {
    /** null jika catatan berat terakhir lebih dari 30 hari saat sesi disimpan. */
    bodyweight_kg: number | null;
    sets_completed: number;
    lifts: LiftEntry[];
  };
  'workout.deleted': Record<string, never>;
  'cardio.saved': {
    minutes: number;
  };
  'cardio.deleted': Record<string, never>;
  'food_day.updated': {
    entry_count: number;
    meal_slots: number;
    protein_target_met: boolean;
  };
  'weight.logged': {
    weight_kg: number;
  };
  'reaction.given': {
    post_id: string;
  };
};

export type ActivityEvent<T extends ActivityEventType = ActivityEventType> = {
  type: T;
  source_id: string;
  local_date: string;
  recorded_at: string;
  payload: ActivityEventPayloads[T];
};

/** Contoh dari PRD, dipakai di seed dan tes Dev B. */
export const sampleWorkoutSavedEvent: ActivityEvent<'workout.saved'> = {
  type: 'workout.saved',
  source_id: 'sample-workout-1',
  local_date: '2026-12-07',
  recorded_at: '2026-12-07T19:30:00+07:00',
  payload: {
    bodyweight_kg: 70,
    sets_completed: 16,
    lifts: [{ lift: 'bench', weight_kg: 60, reps: 5 }],
  },
};

export const sampleActivityEvents: ActivityEvent[] = [
  sampleWorkoutSavedEvent,
  {
    type: 'cardio.saved',
    source_id: 'sample-cardio-1',
    local_date: '2026-12-07',
    recorded_at: '2026-12-07T07:10:00+07:00',
    payload: { minutes: 25 },
  },
  {
    type: 'food_day.updated',
    source_id: '2026-12-07',
    local_date: '2026-12-07',
    recorded_at: '2026-12-07T21:05:00+07:00',
    payload: { entry_count: 4, meal_slots: 3, protein_target_met: true },
  },
  {
    type: 'weight.logged',
    source_id: 'sample-weight-1',
    local_date: '2026-12-07',
    recorded_at: '2026-12-07T06:45:00+07:00',
    payload: { weight_kg: 70 },
  },
];
