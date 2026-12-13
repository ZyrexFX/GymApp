import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate, formatNumber } from '@/shared/i18n/format';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import type { BodyWeightState } from '../hooks/useBodyWeight';
import { WeightDialog } from './WeightDialog';

export function WeightPanel({
  weight,
  compact = false,
}: {
  weight: BodyWeightState;
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const { latest, loading, saving, stale, error, logWeight } = weight;

  const dialog = (
    <WeightDialog
      visible={open}
      saving={saving}
      onClose={() => setOpen(false)}
      onSave={logWeight}
    />
  );

  if (compact) {
    return (
      <>
        <View style={styles.compactCard}>
          <Pressable
            onPress={() => setOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('weight.logWeight')}
            style={({ pressed }) => [styles.compactMain, pressed && styles.pressed]}
          >
            <View style={styles.head}>
              <AppText style={styles.label}>{t('weight.title')}</AppText>
              <Icon name="plus" size={15} color={colors.textMuted} strokeWidth={2.2} />
            </View>
            <View style={styles.valueRow}>
              <AppText style={styles.value}>
                {loading
                  ? '…'
                  : latest
                    ? formatNumber(latest.weight_kg, locale, { maximumFractionDigits: 1 })
                    : '—'}
              </AppText>
              <AppText style={styles.unit}>{t('units.kg')}</AppText>
            </View>
          </Pressable>
          {error ? (
            <AppText variant="tiny" tone="danger">
              {t('errors.generic')}
            </AppText>
          ) : stale ? (
            <AppText style={styles.hint} numberOfLines={2}>
              {t('weight.stale')}
            </AppText>
          ) : null}
        </View>
        {dialog}
      </>
    );
  }

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.head}>
          <View style={styles.titleRow}>
            <View style={styles.icon}>
              <Icon name="weight" size={18} color={colors.primary} strokeWidth={2} />
            </View>
            <AppText variant="smallStrong">{t('weight.latest')}</AppText>
          </View>
          <Button
            label={t('weight.logWeight')}
            size="sm"
            variant="secondary"
            onPress={() => setOpen(true)}
          />
        </View>

        {latest ? (
          <View style={styles.fullValueRow}>
            <AppText variant="numeric">
              {formatNumber(latest.weight_kg, locale, { maximumFractionDigits: 1 })}
            </AppText>
            <AppText variant="tiny" style={styles.date}>
              {t('weight.lastUpdated', { date: formatDate(latest.measured_at, locale) })}
            </AppText>
          </View>
        ) : (
          <View style={styles.fullValueRow}>
            <AppText variant="h3" tone="dim">
              {loading ? t('common.loading') : t('weight.noData')}
            </AppText>
            <AppText variant="tiny">{t('weight.noDataBody')}</AppText>
          </View>
        )}

        {stale ? <InlineNotice tone="warning" body={t('weight.stale')} /> : null}
        {error ? <InlineNotice tone="danger" body={t('errors.generic')} /> : null}
      </Card>

      {dialog}
    </>
  );
}

const styles = StyleSheet.create({
  compactCard: {
    flex: 1,
    minWidth: 0,
    gap: 6,
    padding: 14,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  compactMain: {
    gap: 4,
    borderRadius: radii.sm,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
  hint: {
    fontFamily: fonts.body,
    fontSize: 10,
    lineHeight: 14,
    color: colors.warning,
  },
  card: {
    gap: spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.limeSurface,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.22)',
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  value: {
    fontFamily: fonts.bodyBold,
    fontSize: 20,
    lineHeight: 24,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
  fullValueRow: {
    gap: 4,
  },
  date: {
    marginTop: -2,
  },
});
