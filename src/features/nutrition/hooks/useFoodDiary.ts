import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { useAuth } from '@/shared/auth/AuthProvider';
import { deleteFoodEntry, listFoodEntries, saveFoodEntry } from '../lib/nutritionApi';
import type { MealSlot, SavedFoodEntry } from '../types';

export type DiarySaveInput = {
  entryId: string | null;
  foodId: string | null;
  mealSlot: MealSlot;
  quantityG: number;
  servingLabelEn: string | null;
  servingLabelId: string | null;
};

export function useFoodDiary(localDate: string) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const [entries, setEntries] = useState<SavedFoodEntry[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!userId) {
      setEntries([]);
      setLoading(false);
      return;
    }

    const current = ++requestId.current;
    setLoading(true);
    const result = await listFoodEntries(localDate);
    if (current !== requestId.current) return;

    if (result.error) {
      setError(result.error.message);
    } else {
      setError(null);
      setEntries(result.entries);
    }
    setLoading(false);
  }, [localDate, userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const save = useCallback(
    async (input: DiarySaveInput) => {
      const now = new Date();
      setSaving(true);

      try {
        const result = await saveFoodEntry({
          ...input,
          localDate,
          recordedAt: now.toISOString(),
        });

        // Tetap dalam keadaan menyimpan selama muat ulang supaya dialog tidak
        // bisa mengirim entri kedua saat tombol kembali aktif.
        if (!result.error) await load();
        return result;
      } finally {
        setSaving(false);
      }
    },
    [load, localDate],
  );

  const remove = useCallback(async (entry: SavedFoodEntry) => {
    setDeletingId(entry.id);
    const result = await deleteFoodEntry(entry.id, new Date().toISOString());
    setDeletingId(null);

    if (result.error) return result;

    setEntries((current) => current.filter((item) => item.id !== entry.id));
    return result;
  }, []);

  return { entries, loading, saving, deletingId, error, refresh: load, save, remove };
}
