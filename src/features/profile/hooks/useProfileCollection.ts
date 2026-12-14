import { useCallback, useState } from 'react';

import type { RewardSummaryData } from '@/contracts';
import { supabase } from '@/shared/supabase/client';
import type { ProfileItem } from '../lib/profileItems';

export function useProfileCollection() {
  const [items, setItems] = useState<ProfileItem[] | null>(null);
  const [rewards, setRewards] = useState<RewardSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const reload = useCallback(async (signal?: AbortSignal) => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(false);

    const award = supabase.rpc('get_my_achievements');
    const awarded = await (signal ? award.abortSignal(signal) : award);
    if (signal?.aborted) return;
    if (awarded.error) {
      setError(true);
      setLoading(false);
      return;
    }

    const query = supabase.rpc('get_my_profile_items');
    const exp = supabase.rpc('get_my_exp');
    const [result, summary] = await Promise.all([
      signal ? query.abortSignal(signal) : query,
      signal ? exp.abortSignal(signal) : exp,
    ]);
    if (signal?.aborted) return;

    if (!result.data || result.error || !summary.data || summary.error) {
      setError(true);
      setLoading(false);
      return;
    }

    const snapshot = summary.data as {
      current_level: number;
      total_exp: number;
      protein_balance: number;
      current_streak: number;
    };
    const level = snapshot.current_level;

    setRewards({
      level,
      exp_total: snapshot.total_exp,
      exp_into_level: snapshot.total_exp - 50 * level * (level - 1),
      exp_for_next_level: 100 * level,
      protein_balance: snapshot.protein_balance,
      streak_days: snapshot.current_streak,
      active_exp_boost_multiplier: null,
    });
    setItems(result.data);
    setError(false);
    setLoading(false);
  }, []);

  return { items, rewards, loading, error, reload };
}
