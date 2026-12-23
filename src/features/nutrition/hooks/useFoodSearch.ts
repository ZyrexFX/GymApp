import { useCallback, useEffect, useRef, useState } from 'react';

import type { CustomFoodInput, FoodFilter, FoodSource, SavedFood } from '../types';
import { createCustomFood, deleteCustomFood, searchFoods } from '../lib/foodApi';

const SEARCH_DEBOUNCE_MS = 250;

export function useFoodSearch(filter: FoodFilter = 'all') {
  const [query, setQuery] = useState('');
  const [foods, setFoods] = useState<SavedFood[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const source: FoodSource | null = filter === 'all' ? null : filter;

  const load = useCallback(
    async (term: string, silent = false) => {
      const current = ++requestId.current;
      if (!silent) setLoading(true);

      const result = await searchFoods(term, 50, source);
      if (current !== requestId.current) return;

      if (result.error) {
        setError(result.error.message);
      } else {
        setError(null);
        setFoods(result.foods);
      }
      setLoading(false);
    },
    [source],
  );

  useEffect(() => {
    const trimmed = query.trim();
    const handle = setTimeout(
      () => {
        void load(query);
      },
      trimmed ? SEARCH_DEBOUNCE_MS : 0,
    );

    return () => clearTimeout(handle);
  }, [load, query]);

  const create = useCallback(
    async (input: CustomFoodInput) => {
      setSaving(true);
      const result = await createCustomFood(input);
      setSaving(false);

      if (!result.error) {
        const term = input.nameId || input.nameEn;
        setQuery(term);
        if (term === query) await load(term, true);
      }

      return result;
    },
    [load, query],
  );

  const remove = useCallback(
    async (food: SavedFood) => {
      const result = await deleteCustomFood(food.id);
      if (result.error) {
        await load(query, true);
        return result;
      }

      setFoods((current) => current.filter((item) => item.id !== food.id));
      return result;
    },
    [load, query],
  );

  return {
    query,
    setQuery,
    foods,
    loading,
    saving,
    error,
    refresh: load,
    create,
    remove,
  };
}
