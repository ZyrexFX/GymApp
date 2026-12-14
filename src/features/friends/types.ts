/** Status hubungan pemanggil dengan satu pengguna, sesuai RPC friend_state. */
export type FriendState = 'none' | 'pending_in' | 'pending_out' | 'friend' | 'blocked' | 'self';

export const FRIEND_STATES: FriendState[] = [
  'none',
  'pending_in',
  'pending_out',
  'friend',
  'blocked',
  'self',
];

/** Hasil RPC send_friend_request. */
export type FriendActionResult =
  'pending' | 'accepted' | 'friend' | 'blocked' | 'self' | 'not_found';

export type FriendRequestDirection = 'in' | 'out';

/** Data minimal satu pengguna untuk baris teman, pencarian, dan permintaan. */
export type FriendPerson = {
  userId: string;
  username: string;
  displayName: string | null;
  /** Path tersimpan di bucket avatars; perlu ditandatangani sebelum dipakai. */
  avatarPath: string | null;
  /** Null untuk daftar blokir karena RPC itu tidak mengirim level. */
  level: number | null;
};

export type ProfileSearchResult = FriendPerson & {
  state: FriendState;
};

export type FriendListItem = FriendPerson & {
  friendsSince: string | null;
};

export type FriendRequest = FriendPerson & {
  friendshipId: string;
  direction: FriendRequestDirection;
  createdAt: string;
};

export type BlockedUser = FriendPerson & {
  blockedAt: string;
};

/** Aksi yang boleh muncul untuk sebuah status. */
export type FriendAction =
  'send' | 'cancel' | 'accept' | 'decline' | 'remove' | 'block' | 'unblock';

export type FriendActionInput = {
  userId: string;
  action: FriendAction;
};
