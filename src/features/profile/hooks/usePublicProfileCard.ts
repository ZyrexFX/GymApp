import { useCallback, useEffect, useState } from 'react';

import type { PublicProfileCard } from '@/contracts';
import { resolveAvatarUrl } from '@/shared/lib/image';
import { supabase } from '@/shared/supabase/client';

export function usePublicProfileCard(userId: string | null | undefined) {
  const [card, setCard] = useState<PublicProfileCard | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase || !userId) {
      setCard(null);
      setAvatarUrl(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error: queryError } = await supabase
      .from('public_profile_cards')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (queryError) {
      setError(queryError.message);
      setCard(null);
      setAvatarUrl(null);
      setLoading(false);
      return;
    }

    setError(null);
    setCard(
      data?.user_id && data.username
        ? { ...data, user_id: data.user_id, username: data.username, level: data.level ?? 1 }
        : null,
    );
    setAvatarUrl(data ? await resolveAvatarUrl(supabase, data.avatar_url) : null);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { card, avatarUrl, loading, error, refresh: load };
}
