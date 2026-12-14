import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { useAuth } from '@/shared/auth/AuthProvider';
import { loadHideCalories, loadNutritionTarget, saveHideCalories } from '../lib/nutritionApi';
import type { SavedNutritionTarget } from '../types';

export function useNutritionTarget() {
  const { session, profile } = useAuth();
  const userId = session?.user.id ?? null;

  const [target, setTarget] = useState<SavedNutritionTarget | null>(null);
  const [hideCalories, setHideCalories] = useState(false);
  const [loading, setLoading] = useState(Boolean(userId));
  const [savingPreference, setSavingPreference] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!userId) {
      setTarget(null);
      setLoading(false);
      return;
    }

    const current = ++requestId.current;
    setLoading(true);
    const [targetResult, hidden] = await Promise.all([loadNutritionTarget(), loadHideCalories()]);
    if (current !== requestId.current) return;

    if (targetResult.error) {
      setError(targetResult.error.message);
    } else {
      setError(null);
      setTarget(targetResult.target);
    }
    setHideCalories(hidden);
    setLoading(false);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const toggleHideCalories = useCallback(async () => {
    const next = !hideCalories;
    setHideCalories(next);
    setSavingPreference(true);
    const result = await saveHideCalories(next);
    setSavingPreference(false);

    if (result.error) {
      setHideCalories(!next);
      return false;
    }
    return true;
  }, [hideCalories]);

  return {
    target,
    hideCalories,
    loading: loading && Boolean(userId),
    savingPreference,
    error,
    refresh: load,
    toggleHideCalories,
    timezone: profile?.timezone ?? 'UTC',
  };
}
