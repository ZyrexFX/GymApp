import { StyleSheet, View } from 'react-native';

import type { GameQuest, GameQuestKey } from '@/features/game/types';
import { GAME_QUEST_EXP, GAME_QUEST_PROTEIN } from '@/features/game/types';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { useAnimatedNumber } from '@/shared/motion/useAnimatedNumber';
import { webTransition } from '@/shared/motion/transitions';
import { colors, fonts, motion, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { Icon, type IconName } from '@/shared/ui/Icon';

const CATEGORY_ORDER: Record<GameQuest['category'], number> = {
  activity: 0,
  nutrition: 1,
  light: 2,
};

const QUEST_ICONS: Record<GameQuestKey, IconName> = {
  activity_sets: 'train',
  activity_cardio: 'run',
  nutrition_meals: 'food',
  light_weigh_in: 'weight',
  light_cardio: 'run',
};

export function DailyQuestsCard({
  quests,
  completedQuests,
  progress,
  loading = false,
}: {
  quests: GameQuest[];
  completedQuests: number;
  progress: Partial<Record<GameQuestKey, string>>;
  loading?: boolean;
}) {
  const { t } = useI18n();
  const ordered = [...quests].sort(
    (left, right) => CATEGORY_ORDER[left.category] - CATEGORY_ORDER[right.category],
  );
  const total = ordered.length || 3;
  const shownDone = useAnimatedNumber(completedQuests, { animateOnMount: false });

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="h3">{t('home.quests.title')}</AppText>
        <View style={styles.countChip}>
          <AppText testID="quests-progress" style={styles.countText}>
            {t('home.quests.progress', { done: shownDone, total })}
          </AppText>
        </View>
      </View>

      {loading && ordered.length === 0 ? (
        <AppText variant="small" tone="muted">
          {t('common.loading')}
        </AppText>
      ) : ordered.length === 0 ? (
        <AppText variant="small" tone="muted">
          {t('home.quests.empty')}
        </AppText>
      ) : (
        <View style={styles.list}>
          {ordered.map((quest) => (
            <View key={`${quest.category}-${quest.key}`} style={styles.row}>
              <View
                style={[
                  styles.iconBox,
                  quest.completed && styles.iconBoxDone,
                  webTransition(['background-color', 'border-color'], motion.base),
                ]}
              >
                <Icon
                  name={QUEST_ICONS[quest.key]}
                  size={18}
                  color={quest.completed ? colors.primary : colors.textMuted}
                  strokeWidth={2}
                />
              </View>
              <View style={styles.text}>
                <AppText variant="smallStrong" numberOfLines={2}>
                  {t(`home.quests.names.${quest.key}`)}
                </AppText>
                <AppText variant="tiny" numberOfLines={1}>
                  {quest.completed
                    ? t('home.quests.done', {
                        exp: GAME_QUEST_EXP,
                        protein: GAME_QUEST_PROTEIN,
                      })
                    : (progress[quest.key] ?? t('home.quests.incomplete'))}
                </AppText>
              </View>
              {quest.completed ? (
                <View
                  style={[
                    styles.checkBox,
                    webTransition(['background-color', 'border-color', 'transform'], motion.base),
                  ]}
                >
                  <Icon name="check" size={16} color={colors.primary} strokeWidth={2.6} />
                </View>
              ) : (
                <AppText style={styles.reward}>
                  {t('home.quests.reward', { exp: GAME_QUEST_EXP })}
                </AppText>
              )}
            </View>
          ))}
        </View>
      )}

      <View style={styles.resetRow}>
        <Icon name="timer" size={13} color={colors.textDim} strokeWidth={2} />
        <AppText variant="tiny">{t('home.quests.reset')}</AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  countChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurface,
  },
  countText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 15,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  list: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
  },
  iconBox: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconBoxDone: {
    backgroundColor: colors.limeSurface,
    borderColor: 'rgba(216, 251, 103, 0.24)',
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  reward: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.gold,
    fontVariant: ['tabular-nums'],
  },
  checkBox: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurface,
  },
  resetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
