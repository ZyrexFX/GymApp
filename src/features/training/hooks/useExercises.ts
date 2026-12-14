import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/shared/supabase/client';
import type { ExerciseRow } from '../types';

export function useExercises() {
  const [exercises, setExercises] = useState<ExerciseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) {
      setExercises([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error: queryError } = await supabase
      .from('exercises')
      .select('*')
      .order('is_compound', { ascending: false })
      .order('name_en', { ascending: true });

    if (queryError) {
      setError(queryError.message);
      setExercises([]);
    } else {
      setError(null);
      setExercises((data ?? []) as ExerciseRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { exercises, loading, error, refresh: load };
}
