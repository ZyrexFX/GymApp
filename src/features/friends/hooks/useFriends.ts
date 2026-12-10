import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { useAuth } from '@/shared/auth/AuthProvider';
import { countIncoming } from '../lib/friends';
import {
  acceptFriendRequest,
  blockUser,
  cancelFriendRequest,
  declineFriendRequest,
  listBlockedUsers,
  listFriendRequests,
  listFriends,
  removeFriend,
  unblockUser,
} from '../lib/friendsApi';
import type { BlockedUser, FriendListItem, FriendRequest } from '../types';

export type FriendListAction = 'accept' | 'decline' | 'cancel' | 'remove' | 'block' | 'unblock';

export function useFriends() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const [friends, setFriends] = useState<FriendListItem[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [blocked, setBlocked] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(
    async (silent = false) => {
      if (!userId) {
        setFriends([]);
        setRequests([]);
        setBlocked([]);
        setError(null);
        setLoading(false);
        return;
      }

      const current = ++requestId.current;
      if (!silent) setLoading(true);

      const [friendsResult, requestsResult, blockedResult] = await Promise.all([
        listFriends(),
        listFriendRequests(),
        listBlockedUsers(),
      ]);
      if (current !== requestId.current) return;

      const failure = friendsResult.error ?? requestsResult.error ?? blockedResult.error;
      setError(failure ? failure.message : null);
      setFriends(friendsResult.friends);
      setRequests(requestsResult.requests);
      setBlocked(blockedResult.users);
      setLoading(false);
    },
    [userId],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const run = useCallback(
    async (targetUserId: string, action: FriendListAction) => {
      setBusyUserId(targetUserId);
      setActionError(null);

      let result: { ok: boolean; error: Error | null };
      switch (action) {
        case 'accept':
          result = await acceptFriendRequest(targetUserId);
          break;
        case 'decline':
          result = await declineFriendRequest(targetUserId);
          break;
        case 'cancel':
          result = await cancelFriendRequest(targetUserId);
          break;
        case 'remove':
          result = await removeFriend(targetUserId);
          break;
        case 'block':
          result = await blockUser(targetUserId);
          break;
        case 'unblock':
          result = await unblockUser(targetUserId);
          break;
      }

      if (result.error || !result.ok) {
        setActionError(result.error?.message ?? 'action_failed');
        setBusyUserId(null);
        return false;
      }

      await load(true);
      setBusyUserId(null);
      return true;
    },
    [load],
  );

  return {
    friends,
    requests,
    blocked,
    incomingCount: countIncoming(requests),
    loading,
    error,
    actionError,
    busyUserId,
    refresh: load,
    run,
  };
}
