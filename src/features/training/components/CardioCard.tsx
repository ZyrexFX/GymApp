import { Icon, type IconName } from '@/shared/ui/Icon';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate, formatNumber } from '@/shared/i18n/format';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import type { CardioType, SavedCardio } from '../types';

const TYPE_ICONS: Record<CardioType, IconName> = {
  walk: 'walk',
  run: 'run',
  cycle: 'cycle',
  swim: 'swim',
  row: 'row',
  other: 'timer',
};

export function CardioCard({
  log,
  onEdit,
  onDelete,
}: {
  log: SavedCardio;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t, locale } = useI18n();
  const typeIcon = TYPE_ICONS[log.type];

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.iconBox}>
          <Icon name={typeIcon} size={20} color={colors.primary} strokeWidth={2} />
        </View>
        <View style={styles.headText}>
          <AppText variant="h3">{t(`training.cardio.types.${log.type}`)}</AppText>
          <View style={styles.dateRow}>
            <Icon name="calendar" size={13} color={colors.textDim} strokeWidth={2} />
            <AppText variant="tiny">
              {formatDate(log.performedAt, locale, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </AppText>
          </View>
        </View>
        <View style={styles.badges}>
          <Badge
            label={t('training.cardio.minutesValue', {
              minutes: formatNumber(log.minutes, locale),
            })}
            tone="primary"
          />
          {log.distanceKm != null ? (
            <Badge
              label={t('training.cardio.distanceValue', {
                distance: formatNumber(log.distanceKm, locale),
              })}
              tone="neutral"
            />
          ) : null}
        </View>
      </View>

      <View style={styles.actions}>
        <Button
          label={t('training.editSession')}
          variant="secondary"
          size="sm"
          icon={<Icon name="edit" size={15} color={colors.text} strokeWidth={2} />}
          onPress={onEdit}
        />
        <Button
          label={t('training.cardio.delete')}
          variant="ghost"
          size="sm"
          icon={<Icon name="trash" size={15} color={colors.textMuted} strokeWidth={2} />}
          onPress={onDelete}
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
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: {
    flexShrink: 1,
    gap: 2,
    minWidth: 0,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginLeft: 'auto',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
