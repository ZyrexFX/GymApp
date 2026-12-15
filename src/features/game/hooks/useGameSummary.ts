import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { supabase } from '@/shared/supabase/client';
import { normalizeGameSummary } from '../lib/gameSummary';
import type { GameSummary } from '../types';

export function useGameSummary() {
  const [summary, setSummary] = useState<GameSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) {
      setSummary(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error: rpcError } = await supabase.rpc('get_my_exp');
      if (rpcError) {
        setError(rpcError.message);
        setSummary(null);
      } else {
        setError(null);
        setSummary(normalizeGameSummary(data));
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'network_error');
      setSummary(null);
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return { summary, loading, error, refresh: load };
}
