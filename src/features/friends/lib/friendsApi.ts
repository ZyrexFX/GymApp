import { supabase } from '@/shared/supabase/client';
import type {
  BlockedUser,
  FriendActionResult,
  FriendListItem,
  FriendPerson,
  FriendRequest,
  FriendState,
  ProfileSearchResult,
} from '../types';
import { parseFriendActionResult, parseFriendDirection, parseFriendState } from './friends';

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string') return new Error(error);
  return new Error('network_error');
}

type PersonRow = {
  user_id: string | null;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  level?: number | null;
};

function mapPerson(row: PersonRow): FriendPerson | null {
  if (!row.user_id || !row.username) return null;
  const displayName = row.display_name?.trim();
  return {
    userId: row.user_id,
    username: row.username,
    displayName: displayName ? displayName : null,
    avatarPath: row.avatar_url?.trim() ? row.avatar_url : null,
    level: Number.isFinite(row.level) && row.level ? Number(row.level) : null,
  };
}

export async function loadFriendState(
  userId: string,
): Promise<{ state: FriendState | null; error: Error | null }> {
  if (!supabase) return { state: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('friend_state', { p_user_id: userId });
    if (error) return { state: null, error: new Error(error.message) };
    return { state: parseFriendState(data), error: null };
  } catch (error) {
    return { state: null, error: toError(error) };
  }
}

export async function searchProfiles(
  query: string,
): Promise<{ results: ProfileSearchResult[]; error: Error | null }> {
  if (!supabase) return { results: [], error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('search_profiles', { p_query: query });
    if (error) return { results: [], error: new Error(error.message) };

    const results: ProfileSearchResult[] = [];
    for (const row of data ?? []) {
      const person = mapPerson(row);
      if (!person) continue;
      results.push({ ...person, state: parseFriendState(row.state) ?? 'none' });
    }

    return { results, error: null };
  } catch (error) {
    return { results: [], error: toError(error) };
  }
}

export async function listFriends(): Promise<{
  friends: FriendListItem[];
  error: Error | null;
}> {
  if (!supabase) return { friends: [], error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('list_friends');
    if (error) return { friends: [], error: new Error(error.message) };

    const friends: FriendListItem[] = [];
    for (const row of data ?? []) {
      const person = mapPerson(row);
      if (!person) continue;
      friends.push({ ...person, friendsSince: row.friends_since ?? null });
    }

    return { friends, error: null };
  } catch (error) {
    return { friends: [], error: toError(error) };
  }
}

export async function listFriendRequests(): Promise<{
  requests: FriendRequest[];
  error: Error | null;
}> {
  if (!supabase) return { requests: [], error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('list_friend_requests');
    if (error) return { requests: [], error: new Error(error.message) };

    const requests: FriendRequest[] = [];
    for (const row of data ?? []) {
      const person = mapPerson(row);
      const direction = parseFriendDirection(row.direction);
      if (!person || !direction || !row.friendship_id) continue;
      requests.push({
        ...person,
        friendshipId: row.friendship_id,
        direction,
        createdAt: row.created_at,
      });
    }

    return { requests, error: null };
  } catch (error) {
    return { requests: [], error: toError(error) };
  }
}

export async function listBlockedUsers(): Promise<{
  users: BlockedUser[];
  error: Error | null;
}> {
  if (!supabase) return { users: [], error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('list_blocked_users');
    if (error) return { users: [], error: new Error(error.message) };

    const users: BlockedUser[] = [];
    for (const row of data ?? []) {
      const person = mapPerson(row);
      if (!person) continue;
      users.push({ ...person, blockedAt: row.blocked_at });
    }

    return { users, error: null };
  } catch (error) {
    return { users: [], error: toError(error) };
  }
}

export async function sendFriendRequest(
  userId: string,
): Promise<{ result: FriendActionResult | null; error: Error | null }> {
  if (!supabase) return { result: null, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc('send_friend_request', { p_user_id: userId });
    if (error) return { result: null, error: new Error(error.message) };
    return { result: parseFriendActionResult(data), error: null };
  } catch (error) {
    return { result: null, error: toError(error) };
  }
}

async function runBooleanRpc(
  name:
    | 'accept_friend_request'
    | 'decline_friend_request'
    | 'cancel_friend_request'
    | 'remove_friend'
    | 'block_user'
    | 'unblock_user',
  userId: string,
): Promise<{ ok: boolean; error: Error | null }> {
  if (!supabase) return { ok: false, error: new Error('not_configured') };

  try {
    const { data, error } = await supabase.rpc(name, { p_user_id: userId });
    if (error) return { ok: false, error: new Error(error.message) };
    return { ok: Boolean(data), error: null };
  } catch (error) {
    return { ok: false, error: toError(error) };
  }
}

export function acceptFriendRequest(userId: string) {
  return runBooleanRpc('accept_friend_request', userId);
}

export function declineFriendRequest(userId: string) {
  return runBooleanRpc('decline_friend_request', userId);
}

export function cancelFriendRequest(userId: string) {
  return runBooleanRpc('cancel_friend_request', userId);
}

export function removeFriend(userId: string) {
  return runBooleanRpc('remove_friend', userId);
}

export function blockUser(userId: string) {
  return runBooleanRpc('block_user', userId);
}

export function unblockUser(userId: string) {
  return runBooleanRpc('unblock_user', userId);
}
