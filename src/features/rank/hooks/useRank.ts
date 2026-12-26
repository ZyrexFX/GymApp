import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { supabase } from '@/shared/supabase/client';
import { normalizeRankSnapshot } from '../lib/rankSnapshot';
import type { RankSnapshot } from '../types';

function toMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'network_error';
}

export function useRank() {
  const [snapshot, setSnapshot] = useState<RankSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<RankSnapshot | null> => {
    if (!supabase) {
      setSnapshot(null);
      setError('not_configured');
      setLoading(false);
      return null;
    }

    setLoading(true);
    let next: RankSnapshot | null = null;
    try {
      const { data, error: rpcError } = await supabase.rpc('get_my_rank');
      if (rpcError) {
        setError(rpcError.message);
        setSnapshot(null);
      } else {
        next = normalizeRankSnapshot(data);
        setError(null);
        setSnapshot(next);
      }
    } catch (loadError) {
      setError(toMessage(loadError));
      setSnapshot(null);
    }
    setLoading(false);
    return next;
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const confirm = useCallback(
    async (recordId: string): Promise<RankSnapshot | null> => {
      if (!supabase) {
        setConfirmError('not_configured');
        return null;
      }

      setConfirmingId(recordId);
      setConfirmError(null);

      try {
        const { error: rpcError } = await supabase.rpc('confirm_rank_record', {
          p_record_id: recordId,
        });
        if (rpcError) {
          setConfirmError(rpcError.message);
          setConfirmingId(null);
          return null;
        }
      } catch (confirmFailure) {
        setConfirmError(toMessage(confirmFailure));
        setConfirmingId(null);
        return null;
      }

      setConfirmingId(null);
      return load();
    },
    [load],
  );

  return { snapshot, loading, error, confirmingId, confirmError, refresh: load, confirm };
}

export type RankState = ReturnType<typeof useRank>;
