import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate } from '@/shared/i18n/format';
import { AppText } from '@/shared/ui/AppText';
import type { StoreActivation, StoreItem } from '../store';
import { storeSku } from '../lib/storePresentation';
import { storeColors, storeType } from '../lib/storeTheme';
import { StoreActionButton } from './StoreActionButton';
import { StoreItemIcon } from './StoreItemIcon';

type Operation = 'reroll' | 'activate';

export function StoreInventoryItem({
  item,
  title,
  effect,
  activation,
  activationError,
  canReroll,
  busy,
  disabled,
  isDesktop,
  onAction,
}: {
  item: StoreItem;
  title: string;
  effect: string | null;
  activation?: StoreActivation;
  activationError: boolean;
  canReroll: boolean;
  busy: boolean;
  disabled: boolean;
  isDesktop: boolean;
  onAction: (operation: Operation) => void;
}) {
  const { t, locale } = useI18n();
  const shield = storeSku(item) === 'streak_shield';
  const boost = storeSku(item) === 'exp_boost';

  const action: { operation: Operation; label: string } | null =
    item.kind === 'power_up' && item.charges > 0 && canReroll
      ? { operation: 'reroll', label: t('store.use') }
      : (shield || boost) && !activation && !activationError
        ? { operation: 'activate', label: shield ? t('store.equip') : t('store.activate') }
        : null;

  const activationLine =
    activation?.status === 'boost_active'
      ? `${t('store.boostActive')} ${
          activation.expires_at
            ? formatDate(activation.expires_at, locale, { dateStyle: 'medium', timeStyle: 'short' })
            : ''
        }`.trim()
      : activation?.status === 'shield_equipped'
        ? t('store.shieldEquipped')
        : activation?.status === 'spent'
          ? t('store.spent')
          : null;

  return (
    <View style={[styles.card, isDesktop && styles.cardDesktop]}>
      <View style={styles.main}>
        <StoreItemIcon item={item} size={36} />
        <View style={styles.details}>
          <AppText style={storeType.cardTitle} numberOfLines={2}>
            {title}
          </AppText>
          {effect ? (
            <AppText style={styles.meta} numberOfLines={2}>
              {effect}
            </AppText>
          ) : null}
          {activationLine ? (
            <AppText style={[styles.meta, styles.status]} numberOfLines={2}>
              {activationLine}
            </AppText>
          ) : null}
        </View>
      </View>

      {action ? (
        <StoreActionButton
          label={action.label}
          accessibilityLabel={`${action.label} ${title}`}
          variant="secondary"
          onPress={() => onAction(action.operation)}
          loading={busy}
          disabled={disabled || busy}
          fullWidth={!isDesktop}
          style={isDesktop ? styles.actionDesktop : undefined}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: storeColors.card,
    borderWidth: 1,
    borderColor: storeColors.cardBorder,
    borderRadius: 15,
    padding: 12,
    gap: 10,
  },
  cardDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 14,
  },
  main: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  details: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  meta: {
    ...storeType.small,
    color: storeColors.dim,
  },
  status: {
    color: storeColors.muted,
  },
  actionDesktop: {
    minWidth: 170,
  },
});
