import { useCallback, useEffect, useRef, useState } from 'react';

import { addPostComment, deletePostComment, listPostComments } from '../lib/feedApi';
import type { FeedComment } from '../types';

export function usePostComments(
  postId: string,
  open: boolean,
  onCountChange?: (delta: number) => void,
) {
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await listPostComments(postId);
    setLoading(false);
    setError(result.error ? result.error.message : null);
    setComments(result.comments);
    loaded.current = true;
  }, [postId]);

  useEffect(() => {
    if (!open || loaded.current) return;
    void load();
  }, [load, open]);

  const add = useCallback(
    async (body: string) => {
      setBusy(true);
      setActionError(null);
      const result = await addPostComment(postId, body);
      setBusy(false);
      if (result.error) {
        setActionError(result.error.message);
        return false;
      }

      onCountChange?.(1);
      await load();
      return true;
    },
    [load, onCountChange, postId],
  );

  const remove = useCallback(
    async (commentId: string) => {
      setBusy(true);
      setActionError(null);
      const result = await deletePostComment(commentId);
      setBusy(false);
      if (result.error) {
        setActionError(result.error.message);
        return false;
      }

      setComments((items) => items.filter((comment) => comment.id !== commentId));
      onCountChange?.(-1);
      return true;
    },
    [onCountChange],
  );

  return { comments, loading, error, actionError, busy, load, add, remove };
}
