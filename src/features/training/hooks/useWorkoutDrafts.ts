import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { listWorkoutDrafts, removeWorkoutDraft } from '../lib/workoutStorage';
import { pushWorkoutDraft } from '../lib/workoutApi';
import type { WorkoutDraft } from '../types';

export function useWorkoutDrafts() {
  const [drafts, setDrafts] = useState<WorkoutDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const stored = await listWorkoutDrafts();
      setDrafts(stored);
      setError(null);
    } catch (storageError) {
      setError(storageError instanceof Error ? storageError.message : 'storage_error');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const syncDraft = useCallback(async (draft: WorkoutDraft) => {
    const result = await pushWorkoutDraft(draft);
    if (result.error) return result;

    try {
      await removeWorkoutDraft(draft.id);
      setDrafts((current) => current.filter((item) => item.id !== draft.id));
    } catch {
      // The server row exists; leaving the draft would resend the same session on retry.
    }
    return result;
  }, []);

  const syncAll = useCallback(async () => {
    setSyncing(true);
    let synced = 0;

    for (const draft of drafts) {
      const result = await syncDraft(draft);
      if (result.error) {
        setError(result.error.message);
        break;
      }
      synced += 1;
    }

    setSyncing(false);
    await refresh();
    return { synced };
  }, [drafts, refresh, syncDraft]);

  const discard = useCallback(
    async (id: string) => {
      try {
        await removeWorkoutDraft(id);
        setDrafts((current) => current.filter((draft) => draft.id !== id));
      } catch (storageError) {
        setError(storageError instanceof Error ? storageError.message : 'storage_error');
      }
    },
    [],
  );

  return { drafts, loading, syncing, error, refresh, syncDraft, syncAll, discard };
}
