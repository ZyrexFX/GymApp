import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DAILY_SET_CAP,
  DAILY_SET_EXP,
  LEVEL_UP_PROTEIN,
  WORKOUT_BONUS_EXP,
  WORKOUT_BONUS_SETS,
  WORKOUT_PROTEIN_REWARD,
} from '@/features/game/lib/dailyExp';
import { GAME_QUEST_PROTEIN, type GameQuest, type GameSummary } from '@/features/game/types';
import {
  RANK_TIER_ORDER,
  rankDivisionFor,
  rankNextDivisionGap,
  rankTierRank,
  rankTripleGoldContext,
  type RankDivision,
  type TripleGoldContext,
} from '@/features/rank/lib/rankDivisions';
import { rankLiftOrder, type RankLiftKey, type RankSnapshot } from '@/features/rank/types';
import type { RankTier } from '@/contracts';
import {
  isSetType,
  normalizeSetType,
  type WorkoutDraft,
  type WorkoutPresetExercise,
} from '../types';
import { MAX_SESSION_SECONDS } from './player';
import { summaryOfDraft } from './workoutDraft';

export type WorkoutOrigin = 'fresh' | 'routine';

export type WorkoutPersonalBest = {
  lift: RankLiftKey;
  tier: RankTier;
  e1rmKg: number;
  weightKg: number;
  reps: number;
};

export type WorkoutNextDivision = {
  tier: RankTier;
  division: RankDivision;
  targetE1rmKg: number;
  gapKg: number;
};

export type WorkoutRankUp = {
  lift: RankLiftKey;
  fromTier: RankTier | null;
  toTier: RankTier;
  fromDivision?: RankDivision | null;
  toDivision?: RankDivision | null;
  fromRatio?: number | null;
  ratio?: number | null;
  e1rmKg?: number | null;
  weightKg?: number | null;
  reps?: number | null;
  bodyweightKg?: number | null;
  nextDivision?: WorkoutNextDivision | null;
};

export type WorkoutExpBreakdown = {
  setCount: number;
  setExp: number;
  sessionBonus: number;
  questExp: number;
  streakExp: number;
};

export type WorkoutProteinBreakdown = {
  session: number;
  quests: number;
  level: number;
  other: number;
};

export type WorkoutTripleGold = TripleGoldContext;

export type WorkoutSessionSummary = {
  version: 1;
  workoutId: string;
  name: string;
  localDate: string;
  savedAt: string;
  exerciseCount: number;
  setCount: number;
  completedCount: number;
  volumeKg: number;
  expEarned: number;
  proteinEarned: number;
  proteinBefore: number;
  proteinAfter: number;
  totalExp: number;
  level: number;
  levelBefore: number | null;
  leveledUp: boolean;
  questsCompleted: number;
  questTotal: number;
  quests: GameQuest[];
  streak: number;
  personalBests: WorkoutPersonalBest[];
  /** Durasi sesi di player. Kosong untuk ringkasan lama. */
  durationSeconds?: number;
  /** Asal sesi: mulai kosong atau dari rutinitas. Kosong untuk ringkasan lama. */
  origin?: WorkoutOrigin;
  /** Kenaikan tier/divisi rank pertama pada sesi ini, bila ada. */
  rankUp?: WorkoutRankUp | null;
  /** Semua kenaikan tier/divisi rank pada sesi ini sesuai urutan lift. */
  rankUps?: WorkoutRankUp[];
  /** Progres Triple Gold setelah sesi ini. */
  tripleGold?: WorkoutTripleGold | null;
  /** Rincian EXP sesi untuk kartu hadiah. */
  expBreakdown?: WorkoutExpBreakdown;
  /** Rincian Protein sesi untuk kartu hadiah. */
  proteinBreakdown?: WorkoutProteinBreakdown;
  /** Salinan exercise untuk tombol simpan rutinitas setelah sesi baru. */
  routineExercises?: WorkoutPresetExercise[];
};

export type WorkoutSummaryInput = {
  draft: WorkoutDraft;
  beforeExp: GameSummary | null;
  afterExp: GameSummary | null;
  beforeRank: RankSnapshot | null;
  afterRank: RankSnapshot | null;
  savedAt: string;
  origin?: WorkoutOrigin;
};

const SUMMARY_PREFIX = 'gymapp.workout.summary.';

function summaryKey(id: string): string {
  return `${SUMMARY_PREFIX}${id}`;
}

function delta(after: number | null | undefined, before: number | null | undefined): number {
  if (typeof after !== 'number' || typeof before !== 'number') return 0;
  return Math.max(0, after - before);
}

function liftRecord(snapshot: RankSnapshot | null, lift: RankLiftKey) {
  return snapshot?.lifts.find((entry) => entry.lift === lift)?.all_time ?? null;
}

function collectPersonalBests(
  before: RankSnapshot | null,
  after: RankSnapshot | null,
): WorkoutPersonalBest[] {
  // Without both snapshots we cannot tell which records are new this session.
  if (!before || !after) return [];

  const bests: WorkoutPersonalBest[] = [];
  for (const lift of rankLiftOrder) {
    const next = liftRecord(after, lift);
    if (!next) continue;

    const previous = liftRecord(before, lift);
    if (previous && previous.record_id === next.record_id) continue;

    bests.push({
      lift,
      tier: next.tier,
      e1rmKg: next.e1rm_kg,
      weightKg: next.weight_kg,
      reps: next.reps,
    });
  }

  return bests;
}

export function collectRankUps(
  before: RankSnapshot | null,
  after: RankSnapshot | null,
): WorkoutRankUp[] {
  // Without both snapshots we cannot prove a tier or division increased.
  if (!before || !after) return [];

  const gender = after.gender ?? before?.gender ?? null;
  const promotions: WorkoutRankUp[] = [];

  for (const lift of rankLiftOrder) {
    const next = liftRecord(after, lift);
    if (!next || next.tier === 'Unranked') continue;

    const previous = liftRecord(before, lift);
    const toDivision = rankDivisionFor(next.tier, lift, next.ratio, gender);
    const fromDivision = previous
      ? rankDivisionFor(previous.tier, lift, previous.ratio, before?.gender ?? gender)
      : null;

    if (previous) {
      const nextStanding = rankTierRank(next.tier) * 3 + (toDivision ?? 1);
      const previousStanding = rankTierRank(previous.tier) * 3 + (fromDivision ?? 1);
      if (nextStanding <= previousStanding) continue;
    }

    const nextGap = rankNextDivisionGap(next, lift, gender);

    promotions.push({
      lift,
      fromTier: previous?.tier ?? null,
      toTier: next.tier,
      fromDivision: previous ? fromDivision : null,
      toDivision,
      fromRatio: previous?.ratio ?? null,
      ratio: next.ratio,
      e1rmKg: next.e1rm_kg,
      weightKg: next.weight_kg,
      reps: next.reps,
      bodyweightKg: next.bodyweight_kg,
      nextDivision: nextGap
        ? {
            tier: nextGap.tier,
            division: nextGap.division,
            targetE1rmKg: nextGap.targetE1rmKg,
            gapKg: nextGap.gapKg,
          }
        : null,
    });
  }

  return promotions;
}

export function collectRankUp(
  before: RankSnapshot | null,
  after: RankSnapshot | null,
): WorkoutRankUp | null {
  return collectRankUps(before, after)[0] ?? null;
}

/**
 * Reads the full promotion list while staying compatible with summaries saved
 * before `rankUps` existed and only carried the first `rankUp`.
 */
export function summaryRankUps(
  summary: Pick<WorkoutSessionSummary, 'rankUp' | 'rankUps'> | null | undefined,
): WorkoutRankUp[] {
  if (!summary) return [];
  if (summary.rankUps && summary.rankUps.length > 0) return summary.rankUps;
  return summary.rankUp ? [summary.rankUp] : [];
}

function buildExpBreakdown(
  completedCount: number,
  beforeExp: GameSummary | null,
  afterExp: GameSummary | null,
): WorkoutExpBreakdown {
  const setCount = Math.min(DAILY_SET_CAP, Math.max(0, completedCount));
  return {
    setCount,
    setExp: setCount * DAILY_SET_EXP,
    sessionBonus: completedCount >= WORKOUT_BONUS_SETS ? WORKOUT_BONUS_EXP : 0,
    questExp: delta(afterExp?.questExp, beforeExp?.questExp),
    streakExp: delta(afterExp?.streakExp, beforeExp?.streakExp),
  };
}

function buildProteinBreakdown(
  completedCount: number,
  proteinEarned: number,
  leveledUpCount: number,
  questsCompleted: number,
): WorkoutProteinBreakdown {
  let remaining = Math.max(0, proteinEarned);
  const take = (estimate: number) => {
    const amount = Math.min(Math.max(0, estimate), remaining);
    remaining -= amount;
    return amount;
  };

  const session = take(completedCount >= WORKOUT_BONUS_SETS ? WORKOUT_PROTEIN_REWARD : 0);
  const quests = take(questsCompleted * GAME_QUEST_PROTEIN);
  const level = take(leveledUpCount * LEVEL_UP_PROTEIN);
  const other = remaining;

  return { session, quests, level, other };
}

function routineExercisesFromDraft(draft: WorkoutDraft): WorkoutPresetExercise[] {
  return draft.exercises.map((block) => ({
    exercise: block.exercise,
    sets: block.sets.map((set) => ({
      weightKg: set.weightKg,
      reps: set.reps,
      setType: normalizeSetType(set.setType),
    })),
  }));
}

export function buildWorkoutSummary(input: WorkoutSummaryInput): WorkoutSessionSummary {
  const stats = summaryOfDraft(input.draft);
  const beforeExp = input.beforeExp;
  const afterExp = input.afterExp;
  const origin: WorkoutOrigin = input.origin ?? 'fresh';

  const levelBefore = beforeExp?.currentLevel ?? null;
  const level = afterExp?.currentLevel ?? levelBefore ?? 1;
  const expEarned = delta(afterExp?.totalExp, beforeExp?.totalExp);
  const proteinEarned = delta(afterExp?.proteinBalance, beforeExp?.proteinBalance);
  const questsCompleted = delta(afterExp?.completedQuests, beforeExp?.completedQuests);
  const leveledUpCount = levelBefore !== null ? Math.max(0, level - levelBefore) : 0;
  const rankUps = collectRankUps(input.beforeRank, input.afterRank);
  const rankUp = rankUps[0] ?? null;

  return {
    version: 1,
    workoutId: input.draft.id,
    name: input.draft.name,
    localDate: input.draft.localDate,
    savedAt: input.savedAt,
    exerciseCount: stats.exerciseCount,
    setCount: stats.setCount,
    completedCount: stats.completedCount,
    volumeKg: stats.volumeKg,
    expEarned,
    expBreakdown: buildExpBreakdown(stats.completedCount, beforeExp, afterExp),
    proteinEarned,
    proteinBreakdown: buildProteinBreakdown(
      stats.completedCount,
      proteinEarned,
      leveledUpCount,
      questsCompleted,
    ),
    proteinBefore: beforeExp?.proteinBalance ?? 0,
    proteinAfter: afterExp?.proteinBalance ?? beforeExp?.proteinBalance ?? 0,
    totalExp: afterExp?.totalExp ?? beforeExp?.totalExp ?? 0,
    level,
    levelBefore,
    leveledUp: levelBefore !== null && level > levelBefore,
    questsCompleted,
    questTotal: afterExp?.quests.length ?? beforeExp?.quests.length ?? 0,
    quests: afterExp?.quests ?? beforeExp?.quests ?? [],
    streak: afterExp?.currentStreak ?? beforeExp?.currentStreak ?? 0,
    personalBests: collectPersonalBests(input.beforeRank, input.afterRank),
    durationSeconds: sessionSeconds(input.draft, input.savedAt),
    origin,
    rankUp,
    rankUps,
    tripleGold: rankTripleGoldContext(input.afterRank, rankUp?.bodyweightKg),
    routineExercises: origin === 'fresh' ? routineExercisesFromDraft(input.draft) : undefined,
  };
}

/** Detik dari mulai sesi sampai disimpan, dibatasi 12 jam. */
function sessionSeconds(draft: WorkoutDraft, savedAt: string): number {
  const started = draft.startedAt ? Date.parse(draft.startedAt) : Number.NaN;
  const saved = Date.parse(savedAt);
  if (!Number.isFinite(started) || !Number.isFinite(saved)) return 0;

  const elapsed = Math.floor((saved - started) / 1000);
  if (elapsed <= 0) return 0;
  return Math.min(elapsed, MAX_SESSION_SECONDS);
}

function isPersonalBest(value: unknown): value is WorkoutPersonalBest {
  if (typeof value !== 'object' || value === null) return false;
  const best = value as Partial<WorkoutPersonalBest>;
  return (
    typeof best.lift === 'string' &&
    (rankLiftOrder as readonly string[]).includes(best.lift) &&
    typeof best.tier === 'string' &&
    typeof best.e1rmKg === 'number' &&
    typeof best.weightKg === 'number' &&
    typeof best.reps === 'number'
  );
}

function isQuest(value: unknown): value is GameQuest {
  if (typeof value !== 'object' || value === null) return false;
  const quest = value as Partial<GameQuest>;
  return (
    typeof quest.category === 'string' &&
    typeof quest.key === 'string' &&
    typeof quest.completed === 'boolean'
  );
}

function isRankTierValue(value: unknown): value is RankTier {
  return typeof value === 'string' && (RANK_TIER_ORDER as readonly string[]).includes(value);
}

function isDivisionValue(value: unknown): value is RankDivision {
  return value === 1 || value === 2 || value === 3;
}

function isOptionalNumber(value: unknown): boolean {
  return (
    value === undefined || value === null || (typeof value === 'number' && Number.isFinite(value))
  );
}

function isOptionalDivision(value: unknown): boolean {
  return value === undefined || value === null || isDivisionValue(value);
}

function isNextDivision(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value !== 'object') return false;
  const next = value as Partial<WorkoutNextDivision>;
  return (
    isRankTierValue(next.tier) &&
    isDivisionValue(next.division) &&
    typeof next.targetE1rmKg === 'number' &&
    Number.isFinite(next.targetE1rmKg) &&
    typeof next.gapKg === 'number' &&
    Number.isFinite(next.gapKg)
  );
}

function isRankUp(value: unknown): value is WorkoutRankUp {
  if (typeof value !== 'object' || value === null) return false;
  const rankUp = value as Partial<WorkoutRankUp>;
  return (
    typeof rankUp.lift === 'string' &&
    (rankLiftOrder as readonly string[]).includes(rankUp.lift) &&
    (rankUp.fromTier === null || isRankTierValue(rankUp.fromTier)) &&
    isRankTierValue(rankUp.toTier) &&
    isOptionalDivision(rankUp.fromDivision) &&
    isOptionalDivision(rankUp.toDivision) &&
    isOptionalNumber(rankUp.fromRatio) &&
    isOptionalNumber(rankUp.ratio) &&
    isOptionalNumber(rankUp.e1rmKg) &&
    isOptionalNumber(rankUp.weightKg) &&
    isOptionalNumber(rankUp.reps) &&
    isOptionalNumber(rankUp.bodyweightKg) &&
    isNextDivision(rankUp.nextDivision)
  );
}

function isTripleGold(value: unknown): value is WorkoutTripleGold {
  if (typeof value !== 'object' || value === null) return false;
  const gold = value as Partial<WorkoutTripleGold>;
  return (
    typeof gold.count === 'number' &&
    gold.count >= 0 &&
    typeof gold.total === 'number' &&
    typeof gold.achieved === 'boolean' &&
    Array.isArray(gold.remaining) &&
    gold.remaining.every((entry) => {
      if (typeof entry !== 'object' || entry === null) return false;
      const remaining = entry as Record<string, unknown>;
      return (
        typeof remaining.lift === 'string' &&
        (rankLiftOrder as readonly string[]).includes(remaining.lift) &&
        isOptionalNumber(remaining.currentE1rmKg) &&
        isOptionalNumber(remaining.targetE1rmKg) &&
        isOptionalNumber(remaining.gapKg)
      );
    })
  );
}

function isExpBreakdown(value: unknown): value is WorkoutExpBreakdown {
  if (typeof value !== 'object' || value === null) return false;
  const breakdown = value as Partial<WorkoutExpBreakdown>;
  return (
    typeof breakdown.setCount === 'number' &&
    typeof breakdown.setExp === 'number' &&
    typeof breakdown.sessionBonus === 'number' &&
    typeof breakdown.questExp === 'number' &&
    typeof breakdown.streakExp === 'number'
  );
}

function isProteinBreakdown(value: unknown): value is WorkoutProteinBreakdown {
  if (typeof value !== 'object' || value === null) return false;
  const breakdown = value as Partial<WorkoutProteinBreakdown>;
  return (
    typeof breakdown.session === 'number' &&
    typeof breakdown.quests === 'number' &&
    typeof breakdown.level === 'number' &&
    typeof breakdown.other === 'number'
  );
}

function isRoutineExercise(value: unknown): value is WorkoutPresetExercise {
  if (typeof value !== 'object' || value === null) return false;
  const block = value as Partial<WorkoutPresetExercise>;
  if (typeof block.exercise !== 'object' || block.exercise === null) return false;
  const exercise = block.exercise as Record<string, unknown>;
  if (
    typeof exercise.id !== 'string' ||
    typeof exercise.slug !== 'string' ||
    typeof exercise.nameEn !== 'string' ||
    typeof exercise.nameId !== 'string'
  ) {
    return false;
  }

  return (
    Array.isArray(block.sets) &&
    block.sets.every((set) => {
      if (typeof set !== 'object' || set === null) return false;
      const item = set as { weightKg?: unknown; reps?: unknown; setType?: unknown };
      return (
        typeof item.weightKg === 'string' &&
        typeof item.reps === 'string' &&
        (item.setType === undefined || isSetType(item.setType))
      );
    })
  );
}

export function isWorkoutSummary(value: unknown): value is WorkoutSessionSummary {
  if (typeof value !== 'object' || value === null) return false;
  const summary = value as Partial<WorkoutSessionSummary>;

  return (
    summary.version === 1 &&
    typeof summary.workoutId === 'string' &&
    typeof summary.name === 'string' &&
    typeof summary.localDate === 'string' &&
    typeof summary.savedAt === 'string' &&
    typeof summary.exerciseCount === 'number' &&
    typeof summary.setCount === 'number' &&
    typeof summary.completedCount === 'number' &&
    typeof summary.volumeKg === 'number' &&
    typeof summary.expEarned === 'number' &&
    typeof summary.proteinEarned === 'number' &&
    typeof summary.proteinBefore === 'number' &&
    typeof summary.proteinAfter === 'number' &&
    typeof summary.totalExp === 'number' &&
    typeof summary.level === 'number' &&
    (summary.levelBefore === null || typeof summary.levelBefore === 'number') &&
    typeof summary.leveledUp === 'boolean' &&
    typeof summary.questsCompleted === 'number' &&
    typeof summary.questTotal === 'number' &&
    Array.isArray(summary.quests) &&
    summary.quests.every(isQuest) &&
    typeof summary.streak === 'number' &&
    (summary.durationSeconds === undefined || typeof summary.durationSeconds === 'number') &&
    (summary.origin === undefined || summary.origin === 'fresh' || summary.origin === 'routine') &&
    (summary.rankUp === undefined || summary.rankUp === null || isRankUp(summary.rankUp)) &&
    (summary.rankUps === undefined ||
      (Array.isArray(summary.rankUps) && summary.rankUps.every(isRankUp))) &&
    (summary.tripleGold === undefined ||
      summary.tripleGold === null ||
      isTripleGold(summary.tripleGold)) &&
    (summary.expBreakdown === undefined || isExpBreakdown(summary.expBreakdown)) &&
    (summary.proteinBreakdown === undefined || isProteinBreakdown(summary.proteinBreakdown)) &&
    (summary.routineExercises === undefined ||
      (Array.isArray(summary.routineExercises) &&
        summary.routineExercises.every(isRoutineExercise))) &&
    Array.isArray(summary.personalBests) &&
    summary.personalBests.every(isPersonalBest)
  );
}

/**
 * Where to land after saving a workout. A detected tier/division promotion
 * plays the rank-up transition first; otherwise the summary opens directly.
 */
export function postWorkoutRoute(
  summary: Pick<WorkoutSessionSummary, 'workoutId' | 'rankUp' | 'rankUps'> | null | undefined,
  fallbackWorkoutId: string,
): string {
  const workoutId = summary?.workoutId || fallbackWorkoutId;
  return summaryRankUps(summary).length > 0
    ? `/rank-up/${workoutId}`
    : `/workout-summary/${workoutId}`;
}

export async function writeWorkoutSummary(summary: WorkoutSessionSummary): Promise<void> {
  await AsyncStorage.setItem(summaryKey(summary.workoutId), JSON.stringify(summary));
}

export async function readWorkoutSummary(id: string): Promise<WorkoutSessionSummary | null> {
  const raw = await AsyncStorage.getItem(summaryKey(id));
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    return isWorkoutSummary(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function removeWorkoutSummary(id: string): Promise<void> {
  await AsyncStorage.removeItem(summaryKey(id));
}
