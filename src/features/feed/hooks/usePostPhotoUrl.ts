import { useEffect, useState } from 'react';

import { resolvePostPhotoUrl } from '@/shared/lib/image';
import { supabase } from '@/shared/supabase/client';

/** Menandatangani path foto post sekali per path untuk satu kartu. */
export function usePostPhotoUrl(storedPath: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    if (!storedPath) {
      setUrl(null);
      return;
    }
    if (/^https?:\/\//.test(storedPath)) {
      setUrl(storedPath);
      return;
    }
    if (!supabase) {
      setUrl(null);
      return;
    }

    void resolvePostPhotoUrl(supabase, storedPath)
      .then((next) => {
        if (active) setUrl(next);
      })
      .catch(() => {
        if (active) setUrl(null);
      });

    return () => {
      active = false;
    };
  }, [storedPath]);

  return url;
}
