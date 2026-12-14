import { useCallback, useEffect, useRef, useState } from 'react';

import { canSearch, normalizeSearchQuery } from '../lib/friends';
import { searchProfiles } from '../lib/friendsApi';
import type { FriendState, ProfileSearchResult } from '../types';

const SEARCH_DEBOUNCE_MS = 250;

export function useProfileSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProfileSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const run = useCallback(async (term: string, id?: number) => {
    const current = id ?? ++requestId.current;

    if (!canSearch(term)) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    const result = await searchProfiles(normalizeSearchQuery(term));
    if (current !== requestId.current) return;

    if (result.error) {
      setError(result.error.message);
      setResults([]);
    } else {
      setError(null);
      setResults(result.results);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const trimmed = normalizeSearchQuery(query);

    if (!trimmed) {
      requestId.current += 1;
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    // Naikkan id sekarang supaya hasil query lama yang masih berjalan diabaikan.
    const current = ++requestId.current;
    const handle = setTimeout(() => void run(query, current), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [query, run]);

  const refresh = useCallback(() => run(query), [query, run]);

  const updateState = useCallback((userId: string, state: FriendState) => {
    setResults((current) =>
      current.map((item) => (item.userId === userId ? { ...item, state } : item)),
    );
  }, []);

  return {
    query,
    setQuery,
    results,
    loading,
    error,
    ready: canSearch(query),
    refresh,
    updateState,
  };
}
