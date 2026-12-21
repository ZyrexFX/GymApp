import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { usePwa } from '@/shared/pwa/PwaProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Checkbox } from '@/shared/ui/Checkbox';
import { Icon } from '@/shared/ui/Icon';

/**
 * App-level card in Settings: install status / iOS instructions and the
 * Reduce motion preference that also follows the device setting.
 */
export function AppSettingsCard() {
  const { t } = useI18n();
  const { canInstall, promptInstall, isInstalled, isIos, installOutcome } = usePwa();
  const { reduceMotion, appPreference, setAppPreference } = useReduceMotion();

  const installed = isInstalled || installOutcome === 'accepted';

  return (
    <Card style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.cardTitleRow}>
          <Icon name="download" size={18} color={colors.primary} strokeWidth={2} />
          <AppText variant="h3">{t('pwa.cardTitle')}</AppText>
        </View>
        <AppText variant="tiny">{t('pwa.cardBody')}</AppText>
      </View>

      {installed ? (
        <View style={styles.statusRow}>
          <Icon name="check-circle" size={16} color={colors.primary} strokeWidth={2} />
          <AppText variant="small" style={styles.statusText}>
            {t('pwa.installed')}
          </AppText>
        </View>
      ) : canInstall ? (
        <View style={styles.stack}>
          <Button
            label={t('pwa.install')}
            variant="secondary"
            size="sm"
            icon={<Icon name="download" size={16} color={colors.textMuted} strokeWidth={2} />}
            onPress={() => void promptInstall()}
          />
          {installOutcome === 'dismissed' ? (
            <AppText variant="tiny">{t('pwa.dismissed')}</AppText>
          ) : null}
        </View>
      ) : (
        <View style={styles.statusRow}>
          <Icon name="info" size={16} color={colors.textMuted} strokeWidth={2} />
          <AppText variant="small" style={styles.statusText}>
            {installOutcome === 'dismissed'
              ? t('pwa.dismissed')
              : isIos
                ? t('pwa.iosBody')
                : t('pwa.manualBody')}
          </AppText>
        </View>
      )}

      <View style={styles.divider} />

      <Checkbox
        checked={appPreference}
        onChange={setAppPreference}
        label={t('settings.motion.label')}
        description={t('settings.motion.body')}
      />
      {reduceMotion && !appPreference ? (
        <AppText variant="tiny" tone="primary">
          {t('settings.motion.systemOn')}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  cardHead: {
    gap: 4,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stack: {
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  statusText: {
    flex: 1,
    color: colors.textMuted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
});
