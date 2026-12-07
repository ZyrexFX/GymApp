import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/shared/auth/AuthProvider';
import { toLocalDateString } from '@/shared/i18n/format';
import { deleteWorkout, listWorkouts } from '../lib/workoutApi';
import type { SavedWorkout } from '../types';

export function useWorkoutSessions() {
  const { session: authSession, profile } = useAuth();
  const userId = authSession?.user.id ?? null;
  const timezone = profile?.timezone ?? 'UTC';

  const [sessions, setSessions] = useState<SavedWorkout[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setSessions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const result = await listWorkouts();
    if (result.error) {
      setError(result.error.message);
    } else {
      setError(null);
      setSessions(result.workouts);
    }
    setLoading(false);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const remove = useCallback(
    async (workout: SavedWorkout) => {
      const now = new Date();
      const result = await deleteWorkout(workout.id, {
        localDate: toLocalDateString(now, timezone),
        recordedAt: now.toISOString(),
      });

      if (result.error) return result;

      setSessions((current) => current.filter((item) => item.id !== workout.id));
      return result;
    },
    [timezone],
  );

  return { sessions, loading, error, refresh: load, remove };
}
