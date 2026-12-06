import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/shared/auth/AuthProvider';
import { toLocalDateString } from '@/shared/i18n/format';
import { supabase } from '@/shared/supabase/client';
import type { BodyWeightRow } from '@/shared/supabase/database.types';

const HISTORY_LIMIT = 30;

export function useBodyWeight() {
  const { profile, session } = useAuth();
  const userId = session?.user.id ?? null;
  const timezone = profile?.timezone ?? 'UTC';

  const [history, setHistory] = useState<BodyWeightRow[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase || !userId) {
      setHistory([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error: queryError } = await supabase
      .from('body_weights')
      .select('*')
      .eq('user_id', userId)
      .order('measured_at', { ascending: false })
      .limit(HISTORY_LIMIT);

    if (queryError) {
      setError(queryError.message);
      setHistory([]);
    } else {
      setError(null);
      setHistory(data ?? []);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const logWeight = useCallback(
    async (weightKg: number) => {
      if (!supabase || !userId) {
        return { error: new Error('not_configured') };
      }

      const now = new Date();
      setSaving(true);
      const { data, error: insertError } = await supabase
        .from('body_weights')
        .insert({
          user_id: userId,
          weight_kg: weightKg,
          measured_at: now.toISOString(),
          local_date: toLocalDateString(now, timezone),
          recorded_at: now.toISOString(),
          source: 'manual',
        })
        .select('*')
        .single();
      setSaving(false);

      if (insertError) {
        setError(insertError.message);
        return { error: new Error(insertError.message) };
      }

      setError(null);
      setHistory((current) => [data, ...current.filter((row) => row.id !== data.id)]);
      return { error: null };
    },
    [timezone, userId],
  );

  const latest = history[0] ?? null;

  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (!latest) {
      setStale(false);
      return;
    }
    setStale(Date.now() - new Date(latest.measured_at).getTime() > 30 * 24 * 60 * 60 * 1000);
  }, [latest]);

  return { latest, history, loading, saving, error, stale, logWeight, refresh: load };
}

export type BodyWeightState = ReturnType<typeof useBodyWeight>;
