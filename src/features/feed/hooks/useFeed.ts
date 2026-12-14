import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { reactionAfterToggle } from '../lib/feed';
import { deletePost, listFeed, togglePostReaction } from '../lib/feedApi';
import type { FeedPost } from '../types';

const PAGE_SIZE = 20;

export function useFeed(authorId?: string | null) {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [cursor, setCursor] = useState<{ createdAt: string; id: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(
    async (silent = false) => {
      const current = ++requestId.current;
      if (!silent) setLoading(true);

      const result = await listFeed({ limit: PAGE_SIZE, authorId: authorId ?? null });
      if (current !== requestId.current) return;

      setPosts(result.page.posts);
      setCursor(result.page.nextCursor);
      setError(result.error ? result.error.message : null);
      setLoading(false);
    },
    [authorId],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const loadMore = useCallback(async () => {
    if (!cursor || loadingMore || loading) return;

    setLoadingMore(true);
    const result = await listFeed({
      limit: PAGE_SIZE,
      before: cursor.createdAt,
      beforeId: cursor.id,
      authorId: authorId ?? null,
    });
    setLoadingMore(false);
    if (result.error) {
      setActionError(result.error.message);
      return;
    }

    setPosts((current) => {
      const seen = new Set(current.map((post) => post.id));
      return [...current, ...result.page.posts.filter((post) => !seen.has(post.id))];
    });
    setCursor(result.page.nextCursor);
  }, [authorId, cursor, loading, loadingMore]);

  const react = useCallback(
    async (postId: string) => {
      const current = posts.find((post) => post.id === postId);
      if (!current || busyPostId) return false;

      const optimistic = reactionAfterToggle(current);
      setBusyPostId(postId);
      setActionError(null);
      setPosts((items) =>
        items.map((post) => (post.id === postId ? { ...post, ...optimistic } : post)),
      );

      const result = await togglePostReaction(postId);
      if (result.error || result.reacted === null) {
        setPosts((items) => items.map((post) => (post.id === postId ? current : post)));
        setActionError(result.error?.message ?? 'reaction_failed');
        setBusyPostId(null);
        return false;
      }

      const serverReacted = result.reacted;
      setPosts((items) =>
        items.map((post) =>
          post.id === postId
            ? {
                ...post,
                reacted: serverReacted,
                reactionCount: Math.max(
                  0,
                  current.reactionCount + (serverReacted ? 1 : 0) - (current.reacted ? 1 : 0),
                ),
              }
            : post,
        ),
      );
      setBusyPostId(null);
      return true;
    },
    [busyPostId, posts],
  );

  const remove = useCallback(async (postId: string) => {
    setBusyPostId(postId);
    setActionError(null);
    const result = await deletePost(postId);
    setBusyPostId(null);
    if (result.error) {
      setActionError(result.error.message);
      return false;
    }

    setPosts((items) => items.filter((post) => post.id !== postId));
    return true;
  }, []);

  const adjustCommentCount = useCallback((postId: string, delta: number) => {
    setPosts((items) =>
      items.map((post) =>
        post.id === postId
          ? { ...post, commentCount: Math.max(0, post.commentCount + delta) }
          : post,
      ),
    );
  }, []);

  return {
    posts,
    loading,
    loadingMore,
    hasMore: Boolean(cursor),
    error,
    actionError,
    busyPostId,
    refresh: load,
    loadMore,
    react,
    remove,
    adjustCommentCount,
  };
}
