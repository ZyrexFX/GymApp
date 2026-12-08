import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/shared/auth/AuthProvider';
import { toLocalDateString } from '@/shared/i18n/format';
import { deleteCardio, listCardio, saveCardio } from '../lib/cardioApi';
import type { CardioFormValues } from '../lib/cardio';
import type { CardioType, SavedCardio } from '../types';

export type CardioSaveInput = CardioFormValues & {
  type: CardioType;
  existing?: SavedCardio | null;
};

export function useCardioLogs() {
  const { session: authSession, profile } = useAuth();
  const userId = authSession?.user.id ?? null;
  const timezone = profile?.timezone ?? 'UTC';

  const [logs, setLogs] = useState<SavedCardio[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setLogs([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const result = await listCardio();
    if (result.error) {
      setError(result.error.message);
    } else {
      setError(null);
      setLogs(result.logs);
    }
    setLoading(false);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const save = useCallback(
    async (input: CardioSaveInput) => {
      const now = new Date();
      setSaving(true);
      const result = await saveCardio({
        id: input.existing?.id,
        type: input.type,
        minutes: input.minutes,
        distanceKm: input.distanceKm,
        localDate: input.existing?.localDate ?? toLocalDateString(now, timezone),
        performedAt: input.existing?.performedAt ?? now.toISOString(),
        recordedAt: now.toISOString(),
      });
      setSaving(false);

      if (!result.error) await load();
      return result;
    },
    [load, timezone],
  );

  const remove = useCallback(
    async (log: SavedCardio) => {
      const now = new Date();
      const result = await deleteCardio(log.id, {
        localDate: toLocalDateString(now, timezone),
        recordedAt: now.toISOString(),
      });

      if (result.error) return result;

      setLogs((current) => current.filter((item) => item.id !== log.id));
      return result;
    },
    [timezone],
  );

  return { logs, loading, saving, error, refresh: load, save, remove };
}
