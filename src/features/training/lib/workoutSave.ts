import type { GameSummary } from '@/features/game/types';
import { normalizeGameSummary } from '@/features/game/lib/gameSummary';
import type { RankSnapshot } from '@/features/rank/types';
import { normalizeRankSnapshot } from '@/features/rank/lib/rankSnapshot';
import { supabase } from '@/shared/supabase/client';
import type { WorkoutDraft } from '../types';
import { pushWorkoutDraft } from './workoutApi';
import {
  buildWorkoutSummary,
  writeWorkoutSummary,
  type WorkoutOrigin,
  type WorkoutSessionSummary,
} from './workoutSummary';

export type GameSnapshot = {
  exp: GameSummary | null;
  rank: RankSnapshot | null;
};

async function readExp(): Promise<GameSummary | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('get_my_exp');
    return error ? null : normalizeGameSummary(data);
  } catch {
    return null;
  }
}

async function readRank(): Promise<RankSnapshot | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('get_my_rank');
    return error ? null : normalizeRankSnapshot(data);
  } catch {
    return null;
  }
}

export async function readGameSnapshot(): Promise<GameSnapshot> {
  const [exp, rank] = await Promise.all([readExp(), readRank()]);
  return { exp, rank };
}

/**
 * Simpan sesi lalu hitung ringkasan hadiahnya.
 *
 * Snapshot EXP dan rank diambil sebelum dan sesudah `save_workout_session`.
 * Server tetap otoritatif: selisih yang tampil adalah hasil ledger Dev B,
 * bukan hitungan klien. Bila snapshot gagal, sesi tetap tersimpan dan
 * ringkasan jatuh ke statistik dasar tanpa mengarang hadiah.
 */
export async function saveWorkoutWithSummary(
  draft: WorkoutDraft,
  options: { origin?: WorkoutOrigin } = {},
): Promise<{ summary: WorkoutSessionSummary | null; error: Error | null }> {
  const before = await readGameSnapshot();
  const push = await pushWorkoutDraft(draft);
  if (push.error) return { summary: null, error: push.error };

  const after = await readGameSnapshot();
  const savedAt = new Date().toISOString();
  const summary = buildWorkoutSummary({
    draft,
    beforeExp: before.exp,
    afterExp: after.exp,
    beforeRank: before.rank,
    afterRank: after.rank,
    savedAt,
    origin: options.origin,
  });

  try {
    await writeWorkoutSummary(summary);
  } catch {
    // Ringkasan masih bisa ditampilkan dari statistik dasar di halaman tujuan.
  }

  return { summary, error: null };
}
