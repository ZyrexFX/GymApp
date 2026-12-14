import { StyleSheet, View } from 'react-native';

import { Icon } from '@/shared/ui/Icon';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate } from '@/shared/i18n/format';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { exerciseDisplayName } from '../lib/exercise';
import { summaryOfDraft } from '../lib/workoutDraft';
import type { WorkoutDraft } from '../types';

export function WorkoutDraftCard({
  draft,
  syncing,
  onOpen,
  onSync,
  onDiscard,
}: {
  draft: WorkoutDraft;
  syncing: boolean;
  onOpen: () => void;
  onSync: () => void;
  onDiscard: () => void;
}) {
  const { t, locale } = useI18n();
  const summary = summaryOfDraft(draft);
  const names = draft.exercises
    .slice(0, 3)
    .map((block) => exerciseDisplayName(block.exercise, locale))
    .join(' · ');

  return (
    <Card tone="accent" style={styles.card}>
      <View style={styles.head}>
        <View style={styles.text}>
          <AppText variant="smallStrong">
            {draft.name.trim() || t('training.defaultName')}
          </AppText>
          <AppText variant="tiny">
            {formatDate(draft.performedAt, locale, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
            {' · '}
            {t('training.exerciseCount', { count: summary.exerciseCount })}
            {' · '}
            {t('training.setCount', { count: summary.setCount })}
          </AppText>
          {names ? (
            <AppText variant="tiny" numberOfLines={1}>
              {names}
              {draft.exercises.length > 3
                ? ` · ${t('training.moreExercises', {
                    count: draft.exercises.length - 3,
                  })}`
                : ''}
            </AppText>
          ) : null}
        </View>
        <Badge label={t('training.pendingBadge')} tone="warning" />
      </View>

      <View style={styles.actions}>
        <Button
          label={syncing ? t('training.syncing') : t('training.syncNow')}
          size="sm"
          loading={syncing}
          disabled={syncing}
          icon={<Icon name="upload" size={15} color={colors.onPrimary} strokeWidth={2} />}
          onPress={onSync}
        />
        <Button
          label={t('training.continueDraft')}
          variant="secondary"
          size="sm"
          icon={<Icon name="edit" size={15} color={colors.text} strokeWidth={2} />}
          onPress={onOpen}
        />
        <Button
          label={t('training.discard')}
          variant="ghost"
          size="sm"
          icon={<Icon name="trash" size={15} color={colors.textMuted} strokeWidth={2} />}
          onPress={onDiscard}
          disabled={syncing}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  text: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
