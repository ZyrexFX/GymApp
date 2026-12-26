import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { RankUpScreen } from '@/features/training/components/RankUpScreen';
import {
  collectRankUps,
  type WorkoutRankUp,
  type WorkoutTripleGold,
} from '@/features/training/lib/workoutSummary';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { layout, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { useResponsive } from '@/shared/ui/Screen';
import { focusRing } from '@/shared/ui/styles';
import { useRank } from '../hooks/useRank';
import { rankTripleGoldContext } from '../lib/rankDivisions';
import { formatAchievedAt } from '../lib/rankFormat';
import { summarizeBodyWeight } from '../lib/rankPresentation';
import { rankColors, rankType } from '../lib/rankTheme';
import { LiftRankCard } from './LiftRankCard';

const MOBILE_GUTTER = 20;
const RANK_MAX_WIDTH = 1040;

export function RankScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { isDesktop, isTablet } = useResponsive();
  const { snapshot, loading, error, confirmingId, confirmError, refresh, confirm } = useRank();
  const [refreshFocused, setRefreshFocused] = useState(false);
  const [rankUpReveal, setRankUpReveal] = useState<{
    rankUps: WorkoutRankUp[];
    index: number;
    tripleGold: WorkoutTripleGold | null;
  } | null>(null);

  async function handleConfirm(recordId: string) {
    const before = snapshot;
    const after = await confirm(recordId);
    if (!after) return;

    // Confirming a pending >20% jump is the moment the tier actually changes.
    const rankUps = collectRankUps(before, after);
    if (rankUps.length === 0) return;
    setRankUpReveal({
      rankUps,
      index: 0,
      tripleGold: rankTripleGoldContext(after, rankUps[0].bodyweightKg),
    });
  }

  function advanceRankUpReveal() {
    setRankUpReveal((current) => {
      if (!current) return null;
      if (current.index + 1 < current.rankUps.length) {
        return { ...current, index: current.index + 1 };
      }
      return null;
    });
  }

  const gutter = isDesktop ? spacing.xl : isTablet ? spacing.lg : MOBILE_GUTTER;
  const hasData = Boolean(
    snapshot?.lifts.some((lift) => lift.active !== null || lift.all_time !== null),
  );
  const bodyWeight = snapshot && hasData ? summarizeBodyWeight(snapshot.lifts, locale) : null;
  const revealRankUp = rankUpReveal ? (rankUpReveal.rankUps[rankUpReveal.index] ?? null) : null;

  const policyNotice =
    snapshot?.policy === 'missing_gender'
      ? {
          title: t('rank.policyMissingTitle'),
          body: t('rank.policyMissingBody'),
        }
      : snapshot?.policy === 'unsupported_gender'
        ? {
            title: t('rank.policyUnsupportedTitle'),
            body: t('rank.policyUnsupportedBody'),
          }
        : null;

  return (
    <>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.inner,
            {
              paddingHorizontal: gutter,
              maxWidth: (isDesktop ? RANK_MAX_WIDTH : layout.maxContentWidth) + gutter * 2,
            },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.eyebrowRow}>
              <AppText style={rankType.eyebrow}>{t('rank.eyebrow')}</AppText>
              <Pressable
                onPress={() => void refresh()}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={t('rank.refresh')}
                hitSlop={10}
                onFocus={() => setRefreshFocused(true)}
                onBlur={() => setRefreshFocused(false)}
                style={({ pressed }) => [
                  styles.refresh,
                  pressed && !loading ? styles.refreshPressed : null,
                  refreshFocused ? focusRing : null,
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color={rankColors.body} />
                ) : (
                  <Icon name="refresh" size={15} color={rankColors.body} strokeWidth={2} />
                )}
              </Pressable>
            </View>
            <AppText style={[rankType.title, isDesktop && rankType.titleDesktop]}>
              {t('rank.title')}
            </AppText>
            <AppText style={[styles.subtitle, isDesktop && rankType.subtitleDesktop]}>
              {t(isDesktop ? 'rank.subtitleDesktop' : 'rank.subtitle')}
            </AppText>

            {isDesktop && hasData ? (
              <View style={styles.summary}>
                {bodyWeight ? (
                  <View style={[styles.summaryCard, styles.summaryWeight]}>
                    <AppText style={rankType.panelLabel}>{t('rank.bodyWeightLabel')}</AppText>
                    <AppText style={[rankType.panelValue, rankType.panelValueAccent]}>
                      {bodyWeight} kg
                    </AppText>
                  </View>
                ) : null}
                <View style={styles.summaryCard}>
                  <AppText style={rankType.panelLabel}>{t('rank.tierRangeLabel')}</AppText>
                  <AppText style={rankType.panelValue}>{t('rank.tierRangeValue')}</AppText>
                </View>
              </View>
            ) : isDesktop ? null : (
              <View style={styles.chips}>
                {bodyWeight ? (
                  <View style={styles.chip}>
                    <AppText style={rankType.chip}>
                      {t('rank.bodyWeightChip', { weight: bodyWeight })}
                    </AppText>
                  </View>
                ) : null}
                <View style={styles.chip}>
                  <AppText style={rankType.chipMuted}>{t('rank.tierRange')}</AppText>
                </View>
              </View>
            )}
          </View>

          <View style={[styles.shortcuts, isDesktop && styles.shortcutsDesktop]}>
            <Pressable
              onPress={() => router.push('/store')}
              accessibilityRole="button"
              accessibilityLabel={t('rank.storeCta')}
              testID="rank-open-store"
              style={({ pressed }) => [styles.shortcut, pressed && styles.shortcutPressed]}
            >
              <View style={styles.shortcutIcon}>
                <Icon name="store" size={18} color={rankColors.accent} strokeWidth={2} />
              </View>
              <View style={styles.shortcutText}>
                <AppText style={rankType.howToItemTitle}>{t('rank.storeCta')}</AppText>
                <AppText style={rankType.meta}>{t('rank.storeHint')}</AppText>
              </View>
              <Icon name="arrow-right" size={16} color={rankColors.body} strokeWidth={2} />
            </Pressable>

            <Pressable
              onPress={() => router.push('/game')}
              accessibilityRole="button"
              accessibilityLabel={t('rank.skillTreeCta')}
              testID="rank-open-skill-tree"
              style={({ pressed }) => [styles.shortcut, pressed && styles.shortcutPressed]}
            >
              <View style={styles.shortcutIcon}>
                <Icon name="gamepad" size={18} color={rankColors.accent} strokeWidth={2} />
              </View>
              <View style={styles.shortcutText}>
                <AppText style={rankType.howToItemTitle}>{t('rank.skillTreeCta')}</AppText>
                <AppText style={rankType.meta}>{t('rank.skillTreeHint')}</AppText>
              </View>
              <Icon name="arrow-right" size={16} color={rankColors.body} strokeWidth={2} />
            </Pressable>
          </View>

          {error ? (
            error === 'not_configured' ? (
              <InlineNotice tone="warning" body={t('errors.notConfigured')} />
            ) : (
              <InlineNotice
                tone="danger"
                body={t('rank.loadError')}
                actionLabel={t('common.retry')}
                onAction={() => void refresh()}
              />
            )
          ) : null}

          {policyNotice ? (
            <InlineNotice tone="warning" title={policyNotice.title} body={policyNotice.body} />
          ) : null}

          {confirmError ? <InlineNotice tone="danger" body={t('rank.confirmError')} /> : null}

          {loading && !snapshot ? (
            <View style={styles.loading}>
              <ActivityIndicator color={rankColors.accent} />
              <AppText style={rankType.meta}>{t('common.loading')}</AppText>
            </View>
          ) : null}

          {!loading && !error && (!snapshot || !hasData) ? (
            <EmptyState
              icon={<Icon name="rank-unranked" size={36} />}
              title={t('rank.noDataTitle')}
              body={t('rank.noDataBody')}
              actionLabel={t('rank.goTraining')}
              onAction={() => router.push('/training')}
            />
          ) : null}

          {snapshot && hasData ? (
            <>
              <View style={[styles.cards, isDesktop && styles.cardsDesktop]}>
                {snapshot.lifts.map((lift) => (
                  <LiftRankCard
                    key={lift.lift}
                    lift={lift}
                    locale={locale}
                    confirmingId={confirmingId}
                    onConfirm={(recordId) => void handleConfirm(recordId)}
                    isDesktop={isDesktop}
                  />
                ))}
              </View>

              {isDesktop ? (
                <>
                  <View style={styles.howTo}>
                    <AppText accessibilityRole="header" style={rankType.howToTitle}>
                      {t('rank.howToTitle')}
                    </AppText>
                    <View style={styles.howToGrid}>
                      {[
                        { title: 'rank.howToE1rmTitle', body: 'rank.howToE1rmBody' },
                        { title: 'rank.howToRatioTitle', body: 'rank.howToRatioBody' },
                        { title: 'rank.howToNextTitle', body: 'rank.howToNextBody' },
                      ].map((item) => (
                        <View key={item.title} style={styles.howToItem}>
                          <AppText style={rankType.howToItemTitle}>{t(item.title)}</AppText>
                          <AppText style={rankType.meta}>{t(item.body)}</AppText>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={styles.updatedRow}>
                    <AppText style={rankType.meta}>
                      {t('rank.windowNote', { days: snapshot.active_window_days })}
                    </AppText>
                    <AppText style={rankType.meta}>
                      {t('rank.updatedLabel', {
                        date: formatAchievedAt(snapshot.generated_at, locale),
                      })}
                    </AppText>
                  </View>
                </>
              ) : (
                <View style={styles.footnote}>
                  <AppText style={rankType.footnote}>{t('rank.footnote')}</AppText>
                  <View style={styles.footnoteMeta}>
                    <AppText style={rankType.meta}>
                      {t('rank.windowNote', { days: snapshot.active_window_days })}
                    </AppText>
                    <AppText style={rankType.meta}>
                      {t('rank.updatedLabel', {
                        date: formatAchievedAt(snapshot.generated_at, locale),
                      })}
                    </AppText>
                  </View>
                </View>
              )}
            </>
          ) : null}
        </View>
      </ScrollView>
      {rankUpReveal && revealRankUp ? (
        <RankUpScreen
          key={`${rankUpReveal.index}-${revealRankUp.lift}-${revealRankUp.toTier}-${revealRankUp.toDivision ?? ''}`}
          visible
          rankUp={revealRankUp}
          tripleGold={rankUpReveal.tripleGold}
          onDone={advanceRankUpReveal}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: rankColors.bg,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    marginBottom: spacing.sm,
  },
  eyebrowRow: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  refresh: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    marginRight: -6,
  },
  refreshPressed: {
    backgroundColor: rankColors.chip,
  },
  subtitle: {
    ...rankType.subtitle,
    marginTop: 5,
    marginBottom: 22,
  },
  shortcuts: {
    gap: 8,
    marginBottom: spacing.md,
  },
  shortcutsDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  shortcut: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: rankColors.cardBorder,
    backgroundColor: rankColors.card,
  },
  shortcutPressed: {
    backgroundColor: rankColors.chip,
  },
  shortcutIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: rankColors.footnote,
  },
  shortcutText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.sm,
  },
  chip: {
    minHeight: 20,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: rankColors.chip,
  },
  summary: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: rankColors.cardBorder,
    backgroundColor: rankColors.card,
  },
  summaryWeight: {
    borderColor: rankColors.summaryWeightBorder,
    backgroundColor: rankColors.summaryWeight,
  },
  cards: {
    gap: 8,
  },
  cardsDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  howTo: {
    marginTop: 24,
    padding: 20,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: rankColors.cardBorder,
    backgroundColor: rankColors.footnote,
    gap: 14,
  },
  howToGrid: {
    flexDirection: 'row',
    gap: 14,
  },
  howToItem: {
    flex: 1,
    minWidth: 0,
    gap: 3,
    padding: 12,
    borderRadius: 8,
    backgroundColor: rankColors.chip,
  },
  updatedRow: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  footnote: {
    marginTop: spacing.sm,
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: rankColors.cardBorder,
    backgroundColor: rankColors.footnote,
    gap: 4,
  },
  footnoteMeta: {
    gap: 2,
  },
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
  },
});
