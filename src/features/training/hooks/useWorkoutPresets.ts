import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/shared/auth/AuthProvider';
import {
  duplicatePreset,
  listWorkoutPresets,
  writeWorkoutPresets,
} from '../lib/workoutPresets';
import type { WorkoutPreset } from '../types';

export function useWorkoutPresets() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const [presets, setPresets] = useState<WorkoutPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const stored = await listWorkoutPresets(userId);
      setPresets(stored);
      setError(null);
    } catch (storageError) {
      setError(storageError instanceof Error ? storageError.message : 'storage_error');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const persist = useCallback(
    async (next: WorkoutPreset[]) => {
      setPresets(next);
      try {
        await writeWorkoutPresets(userId, next);
        setError(null);
        return { error: null };
      } catch (storageError) {
        setError(storageError instanceof Error ? storageError.message : 'storage_error');
        return { error: new Error('storage_error') };
      }
    },
    [userId],
  );

  const save = useCallback(
    async (preset: WorkoutPreset) => {
      const next = [preset, ...presets.filter((item) => item.id !== preset.id)];
      return persist(next);
    },
    [persist, presets],
  );

  const remove = useCallback(
    async (presetId: string) => {
      const next = presets.filter((item) => item.id !== presetId);
      return persist(next);
    },
    [persist, presets],
  );

  const rename = useCallback(
    async (presetId: string, name: string) => {
      const next = presets.map((item) =>
        item.id === presetId
          ? { ...item, name: name.trim() || item.name, updatedAt: new Date().toISOString() }
          : item,
      );
      return persist(next);
    },
    [persist, presets],
  );

  const duplicate = useCallback(
    async (preset: WorkoutPreset) => {
      const copy = duplicatePreset(preset);
      const next = [copy, ...presets];
      const result = await persist(next);
      return { ...result, preset: copy };
    },
    [persist, presets],
  );

  return { presets, loading, error, refresh, save, remove, rename, duplicate };
}
