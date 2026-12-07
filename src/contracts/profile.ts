/**
 * Kontrak 2: Dev B -> Dev A.
 * public_profile_cards hanya boleh berisi data yang aman dilihat teman.
 * Tier dan streak null untuk pengguna yang bukan diri sendiri/teman.
 */

export type RankTier =
  | "Unranked"
  | "Iron"
  | "Bronze"
  | "Silver"
  | "Gold"
  | "Platinum"
  | "Diamond"
  | "Elite";

export type PublicProfileCard = {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  level: number;
  title: string | null;
  frame_key: string | null;
  squat_tier: string | null;
  bench_tier: string | null;
  deadlift_tier: string | null;
  streak: number | null;
  cosmetics?: unknown;
};

/** Ringkasan reward untuk layar Dev A; angka berasal dari ledger Dev B. */
export type RewardSummaryData = {
  level: number;
  exp_total: number;
  exp_into_level: number;
  exp_for_next_level: number;
  protein_balance: number;
  streak_days: number;
  active_exp_boost_multiplier: number | null;
};

/** Props stub FriendActions milik Dev A; dipasang Dev B di /u/[id]. */
export type FriendActionsProps = {
  userId: string;
  isFriend: boolean;
  isBlocked: boolean;
  onAdd?: () => void;
  onRemove?: () => void;
  onBlock?: () => void;
};

export type ProfileCardProps = {
  card: PublicProfileCard;
  avatarUrl?: string | null;
  onPress?: () => void;
};
