import type {
  FriendAction,
  FriendActionResult,
  FriendRequest,
  FriendRequestDirection,
  FriendState,
} from '../types';
import { FRIEND_STATES } from '../types';

export const SEARCH_MIN_LENGTH = 2;

/** Rapikan input pencarian: buang spasi tepi dan spasi ganda. */
export function normalizeSearchQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/** Pencarian baru dikirim setelah minimal dua karakter agar tidak membanjiri server. */
export function canSearch(raw: string): boolean {
  return normalizeSearchQuery(raw).length >= SEARCH_MIN_LENGTH;
}

export function parseFriendState(value: unknown): FriendState | null {
  return typeof value === 'string' && (FRIEND_STATES as string[]).includes(value)
    ? (value as FriendState)
    : null;
}

export function parseFriendActionResult(value: unknown): FriendActionResult | null {
  switch (value) {
    case 'pending':
    case 'accepted':
    case 'friend':
    case 'blocked':
    case 'self':
    case 'not_found':
      return value;
    default:
      return null;
  }
}

export function parseFriendDirection(value: unknown): FriendRequestDirection | null {
  return value === 'in' || value === 'out' ? value : null;
}

/** Aksi yang tersedia untuk satu status; urutan dipakai tombol di UI. */
export function friendActionsFor(state: FriendState): FriendAction[] {
  switch (state) {
    case 'none':
      return ['send', 'block'];
    case 'pending_out':
      return ['cancel', 'block'];
    case 'pending_in':
      return ['accept', 'decline', 'block'];
    case 'friend':
      return ['remove', 'block'];
    case 'blocked':
      return ['unblock'];
    case 'self':
      return [];
  }
}

/** Perkiraan status setelah aksi lokal berhasil. */
export function stateAfterAction(state: FriendState, action: FriendAction): FriendState {
  switch (action) {
    case 'send':
      return 'pending_out';
    case 'accept':
      return 'friend';
    case 'cancel':
    case 'decline':
    case 'remove':
    case 'unblock':
      return 'none';
    case 'block':
      return 'blocked';
  }
}

/**
 * Status setelah RPC send_friend_request. Permintaan balik diterima server,
 * jadi hasilnya bisa langsung 'friend' walau status awal 'pending_in'.
 */
export function stateAfterResult(current: FriendState, result: FriendActionResult): FriendState {
  switch (result) {
    case 'pending':
      return 'pending_out';
    case 'accepted':
    case 'friend':
      return 'friend';
    case 'blocked':
      return 'blocked';
    case 'self':
      return current;
    case 'not_found':
      return current;
  }
}

export function countIncoming(requests: FriendRequest[]): number {
  return requests.filter((request) => request.direction === 'in').length;
}

/** Kunci i18n untuk label status, mis. social.friends.state.pending_in. */
export function friendStateKey(state: FriendState): string {
  return `social.friends.state.${state}`;
}
