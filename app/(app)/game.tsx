import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';

import { createId } from '@/features/training/lib/workoutDraft';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { supabase } from '@/shared/supabase/client';
import { spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Screen } from '@/shared/ui/Screen';

const paths = ['strength', 'endurance', 'nutrition', 'discipline'] as const;
const costs = [1, 1, 2, 2, 3];
const titles = ['Ironclad', 'Marathoner', 'Macro Master', 'Unbroken'];
type Path = (typeof paths)[number];
type Tree = {
  points_earned: number;
  points_available: number;
  protein_balance: number;
  unlocks: { path: Path; node: number }[];
};
type QuestBoard = {
  local_date: string;
  refresh_at: string;
  current_streak: number;
  shield_provisional: boolean;
  quests: { key: string; completed: boolean }[];
};
const questCopy = {
  id: {
    title: 'Quest harian',
    streak: 'Streak aktif',
    days: 'hari aktif',
    provisional:
      'Streak Shield melindungi sementara sampai batas sinkronisasi lewat. Log susulan bisa membuat Shield tidak terpakai.',
    completed: 'Selesai',
    open: 'Belum selesai',
    reroll: 'Ganti quest ringan gratis',
    replaced: 'Quest ringan sudah diganti.',
    unavailable: 'Quest ringan tidak bisa diganti hari ini.',
    reset:
      'Quest berganti tengah malam waktu profil. Streak memberi toleransi tiga hari tanpa aktivitas.',
    labels: {
      activity_sets: 'Selesaikan 12 set atau 20 menit cardio',
      activity_cardio: 'Cardio 20 menit',
      nutrition_meals: 'Catat tiga waktu makan',
      light_weigh_in: 'Catat berat badan',
      light_cardio: 'Cardio 10 menit',
    },
  },
  en: {
    title: 'Daily quests',
    streak: 'Current streak',
    days: 'active days',
    provisional:
      'Streak Shield is protecting this streak until the sync window closes. Late logs may save the shield.',
    completed: 'Complete',
    open: 'Incomplete',
    reroll: 'Reroll light quest for free',
    replaced: 'Light quest replaced.',
    unavailable: 'The light quest cannot be replaced today.',
    reset:
      'Quests refresh at midnight in your profile time zone. A streak allows a gap of three inactive days.',
    labels: {
      activity_sets: 'Complete 12 sets or 20 minutes of cardio',
      activity_cardio: 'Do 20 minutes of cardio',
      nutrition_meals: 'Log three meal slots',
      light_weigh_in: 'Log your weight',
      light_cardio: 'Do 10 minutes of cardio',
    },
  },
};
const copy = {
  id: {
    title: 'Pohon Skill',
    available: 'Poin tersedia',
    loading: 'Memuat skill…',
    error: 'Skill tidak bisa dimuat.',
    retry: 'Muat ulang',
    open: 'Buka',
    owned: 'Aktif',
    locked: 'Buka node sebelumnya',
    short: 'Poin tidak cukup',
    point: 'poin',
    reset: 'Reset (500 Protein)',
    cancel: 'Batal',
    confirm:
      'Bayar 500 Protein untuk mengembalikan semua poin? Bonus lama tetap berlaku. Title dan bingkai dari jalur ini dinonaktifkan.',
    failed: 'Aksi belum terkonfirmasi. Muat ulang atau coba lagi.',
    changed: 'Status berubah. Data sudah dimuat ulang.',
    names: ['Strength', 'Endurance', 'Nutrition', 'Discipline'],
    exp: ['EXP latihan', 'EXP cardio', 'EXP log makanan', 'EXP quest dan streak'],
    special: [
      '+20 EXP per hari saat rekor diterima',
      'Batas cardio naik dari 30 ke 40 menit',
      '+5 Protein per hari log lengkap',
      'Satu ganti quest gratis per hari',
    ],
    cosmetic: 'Title dan bingkai',
  },
  en: {
    title: 'Skill Tree',
    available: 'Available points',
    loading: 'Loading skills…',
    error: 'Could not load skills.',
    retry: 'Reload',
    open: 'Unlock',
    owned: 'Active',
    locked: 'Unlock the previous node',
    short: 'Not enough points',
    point: 'points',
    reset: 'Reset (500 Protein)',
    cancel: 'Cancel',
    confirm:
      'Pay 500 Protein to refund all points? Past bonuses stay. Titles and frames from these paths are deactivated.',
    failed: 'Action not confirmed. Reload or try again.',
    changed: 'Status changed. The tree has been refreshed.',
    names: ['Strength', 'Endurance', 'Nutrition', 'Discipline'],
    exp: ['workout EXP', 'cardio EXP', 'food log EXP', 'quest and streak EXP'],
    special: [
      '+20 EXP per day when a record is accepted',
      'Cardio cap rises from 30 to 40 minutes',
      '+5 Protein per complete food logging day',
      'One free quest reroll per day',
    ],
    cosmetic: 'Title and frame',
  },
};

export default function GameScreen() {
  const { locale, t } = useI18n();
  const text = copy[locale];
  const daily = questCopy[locale];
  const router = useRouter();
  const [tree, setTree] = useState<Tree>();
  const [board, setBoard] = useState<QuestBoard>();
  const [lastReroll, setRerollNotice] = useState<{
    date: string;
    status: 'replaced' | 'unavailable';
  }>();
  const rerollNotice = lastReroll?.date === board?.local_date ? lastReroll?.status : undefined;
  const refreshAt = useRef<number>(0);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<'failed' | 'changed'>();
  const [busy, setBusy] = useState(false);
  const request = useRef<string | undefined>(undefined);
  const [confirm, setConfirm] = useState(false);
  const acting = useRef(false);

  const reload = useCallback(async (signal?: AbortSignal) => {
    const query = supabase?.rpc('get_my_skill_tree');
    const quests = supabase?.rpc('get_my_quest_streak');
    const [result, dailyResult] = await Promise.all([
      signal ? query?.abortSignal(signal) : query,
      signal ? quests?.abortSignal(signal) : quests,
    ]);
    if (signal?.aborted) return;
    if (!result?.data || result.error || !dailyResult?.data || dailyResult.error)
      return setError(true);
    setTree(result.data as Tree);
    setBoard(dailyResult.data as QuestBoard);
    refreshAt.current = Date.parse((dailyResult.data as QuestBoard).refresh_at);
    setError(false);
  }, []);

  async function reroll() {
    if (!supabase || !board || acting.current) return;
    acting.current = true;
    setBusy(true);
    setNotice(undefined);
    setRerollNotice(undefined);
    try {
      const { data, error: rerollError } = await supabase.rpc('reroll_skill_quest', {
        p_local_date: board.local_date,
      });
      if (rerollError) throw rerollError;
      setRerollNotice({
        date: board.local_date,
        status: data === 'rerolled' ? 'replaced' : 'unavailable',
      });
    } catch {
      setNotice('failed');
    } finally {
      await reload();
      acting.current = false;
      setBusy(false);
    }
  }
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      setRerollNotice(undefined);
      const refresh = async () => {
        await reload(controller.signal);
        if (
          !controller.signal.aborted &&
          Number.isFinite(refreshAt.current) &&
          refreshAt.current > 0
        ) {
          refreshTimer.current = setTimeout(
            () => void refresh(),
            Math.max(1000, refreshAt.current - Date.now()),
          );
        }
      };
      void refresh();
      return () => {
        controller.abort();
        clearTimeout(refreshTimer.current);
      };
    }, [reload]),
  );

  async function change(path?: Path, node?: number) {
    if (!supabase || acting.current) return;
    acting.current = true;
    setBusy(true);
    setNotice(undefined);
    try {
      const result =
        path && node
          ? await supabase.rpc('unlock_skill_node', { p_path: path, p_node: node })
          : await supabase.rpc('reset_skill_tree', {
              p_request_id: (request.current ??= createId()),
            });
      if (result.error) throw result.error;
      if (!path) {
        setConfirm(false);
        request.current = undefined;
      }
      if (!['unlocked', 'already_unlocked', 'reset', 'already_reset'].includes(result.data))
        setNotice('changed');
    } catch {
      setNotice('failed');
    } finally {
      await reload();
      acting.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen>
      <AppText accessibilityRole="header" variant="h1">
        {text.title}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button label={t('game.rankCta')} onPress={() => router.push('/rank')} />
        <Button
          label={t('game.storeCta')}
          variant="secondary"
          onPress={() => router.push('/store')}
        />
      </View>
      {!tree && !error && <AppText accessibilityLiveRegion="polite">{text.loading}</AppText>}
      {error && (
        <>
          <AppText accessibilityRole="alert" tone="danger">
            {text.error}
          </AppText>
          <Button label={text.retry} onPress={() => void reload()} />
        </>
      )}
      {notice && <AppText accessibilityLiveRegion="polite">{text[notice]}</AppText>}
      {board && (
        <Card style={{ gap: spacing.sm }}>
          <AppText accessibilityRole="header" variant="h2">
            {daily.title}
          </AppText>
          <AppText variant="smallStrong">
            {daily.streak}: {board.current_streak} {daily.days}
          </AppText>
          {board.shield_provisional && <AppText tone="muted">{daily.provisional}</AppText>}
          {board.quests.map(({ key, completed }) => (
            <View key={key}>
              <AppText>{daily.labels[key as keyof typeof daily.labels] ?? key}</AppText>
              <AppText tone={completed ? 'accent' : 'muted'}>
                {completed ? daily.completed : daily.open} · 40 EXP + 10 Protein
              </AppText>
            </View>
          ))}
          {tree?.unlocks.some(({ path, node }) => path === 'discipline' && node === 3) &&
            board.quests.some(({ key, completed }) => key.startsWith('light_') && !completed) &&
            !rerollNotice && (
              <Button
                label={daily.reroll}
                disabled={busy || error || confirm}
                variant="secondary"
                onPress={() => void reroll()}
              />
            )}
          {rerollNotice && (
            <AppText accessibilityLiveRegion="polite">{daily[rerollNotice]}</AppText>
          )}
          <AppText tone="muted">{daily.reset}</AppText>
        </Card>
      )}
      {tree && (
        <>
          <AppText variant="h2">
            {text.available}: {tree.points_available} / {tree.points_earned}
          </AppText>
          {paths.map((path, index) => {
            const active = new Set(
              tree.unlocks.filter((item) => item.path === path).map((item) => item.node),
            );
            return (
              <Card key={path} style={{ gap: spacing.sm }}>
                <AppText accessibilityRole="header" variant="h3">
                  {text.names[index]}
                </AppText>
                {costs.map((cost, i) => {
                  const node = i + 1;
                  const effect =
                    node === 5
                      ? `${text.cosmetic}: ${titles[index]}`
                      : node === 3
                        ? text.special[index]
                        : `+${node === 4 ? 10 : 5}% ${text.exp[index]}`;
                  const reason = active.has(node)
                    ? text.owned
                    : i > 0 && !active.has(i)
                      ? text.locked
                      : cost > tree.points_available
                        ? text.short
                        : undefined;
                  return (
                    <View key={node} style={{ gap: spacing.xs, paddingVertical: spacing.xs }}>
                      <AppText variant="smallStrong">
                        {node}. {effect}
                      </AppText>
                      <AppText tone="muted">
                        {cost} {text.point}
                        {reason ? ` · ${reason}` : ''}
                      </AppText>
                      {!reason && (
                        <Button
                          label={`${text.open} ${text.names[index]} ${node}`}
                          disabled={busy || error || confirm}
                          onPress={() => void change(path, node)}
                        />
                      )}
                    </View>
                  );
                })}
              </Card>
            );
          })}
          <Card style={{ gap: spacing.sm }}>
            <AppText>{tree.protein_balance} Protein</AppText>
            {confirm && <AppText>{text.confirm}</AppText>}
            <Button
              label={text.reset}
              variant="secondary"
              disabled={busy || error || tree.protein_balance < 500 || !tree.unlocks.length}
              onPress={() => (confirm ? void change() : setConfirm(true))}
            />
            {confirm && (
              <Button
                label={text.cancel}
                variant="secondary"
                disabled={busy}
                onPress={() => setConfirm(false)}
              />
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}
