import { Scale } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate, formatWeight } from '@/shared/i18n/format';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { WeightDialog } from './WeightDialog';
import type { BodyWeightState } from '../hooks/useBodyWeight';

export function WeightPanel({ weight }: { weight: BodyWeightState }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const { latest, loading, saving, stale, error, logWeight } = weight;

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.head}>
          <View style={styles.titleRow}>
            <View style={styles.icon}>
              <Scale size={18} color={colors.primary} strokeWidth={2} />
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
          <View style={styles.valueRow}>
            <AppText variant="numeric">{formatWeight(latest.weight_kg, locale)}</AppText>
            <AppText variant="tiny" style={styles.date}>
              {t('weight.lastUpdated', { date: formatDate(latest.measured_at, locale) })}
            </AppText>
          </View>
        ) : (
          <View style={styles.valueRow}>
            <AppText variant="h3" tone="dim">
              {loading ? t('common.loading') : t('weight.noData')}
            </AppText>
            <AppText variant="tiny">{t('weight.noDataBody')}</AppText>
          </View>
        )}

        {stale ? <InlineNotice tone="warning" body={t('weight.stale')} /> : null}
        {error ? <InlineNotice tone="danger" body={t('errors.generic')} /> : null}
      </Card>

      <WeightDialog
        visible={open}
        saving={saving}
        onClose={() => setOpen(false)}
        onSave={logWeight}
      />
    </>
  );
}

const styles = StyleSheet.create({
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
    backgroundColor: '#3A2C22',
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.35)',
  },
  valueRow: {
    gap: 4,
  },
  date: {
    marginTop: -2,
  },
});
