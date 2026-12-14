import { useCallback, useEffect, useRef, useState } from 'react';

import { stateAfterAction, stateAfterResult } from '../lib/friends';
import {
  acceptFriendRequest,
  blockUser,
  cancelFriendRequest,
  declineFriendRequest,
  loadFriendState,
  removeFriend,
  sendFriendRequest,
  unblockUser,
} from '../lib/friendsApi';
import type { FriendAction, FriendState } from '../types';

export function useFriendActions(
  userId: string,
  initial?: { isFriend?: boolean; isBlocked?: boolean },
) {
  const [state, setState] = useState<FriendState>(() =>
    initial?.isBlocked ? 'blocked' : initial?.isFriend ? 'friend' : 'none',
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    const result = await loadFriendState(userId);
    if (current !== requestId.current) return;

    if (result.error) {
      setError(result.error.message);
    } else {
      setError(null);
      if (result.state) setState(result.state);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const perform = useCallback(
    async (action: FriendAction) => {
      setBusy(true);
      setError(null);

      if (action === 'send') {
        const result = await sendFriendRequest(userId);
        if (result.error || !result.result || result.result === 'blocked') {
          // Jangan bocorkan blokir dari pihak lain: tetap tampilkan state lama.
          setError(result.error?.message ?? 'action_failed');
          setBusy(false);
          return false;
        }
        setState((current) => stateAfterResult(current, result.result!));
        setBusy(false);
        return true;
      }

      let outcome: { ok: boolean; error: Error | null };
      switch (action) {
        case 'accept':
          outcome = await acceptFriendRequest(userId);
          break;
        case 'decline':
          outcome = await declineFriendRequest(userId);
          break;
        case 'cancel':
          outcome = await cancelFriendRequest(userId);
          break;
        case 'remove':
          outcome = await removeFriend(userId);
          break;
        case 'block':
          outcome = await blockUser(userId);
          break;
        case 'unblock':
          outcome = await unblockUser(userId);
          break;
      }

      if (outcome.error || !outcome.ok) {
        setError(outcome.error?.message ?? 'action_failed');
        setBusy(false);
        return false;
      }

      setState((current) => stateAfterAction(current, action));
      setBusy(false);
      return true;
    },
    [userId],
  );

  return { state, loading, busy, error, refresh: load, perform };
}
