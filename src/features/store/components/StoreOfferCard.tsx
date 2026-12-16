import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { offerState, type StoreOffer } from '../store';
import { shortfall } from '../lib/storePresentation';
import { storeColors, storeType } from '../lib/storeTheme';
import { StoreActionButton } from './StoreActionButton';
import { StoreItemIcon } from './StoreItemIcon';

export function StoreOfferCard({
  offer,
  title,
  label,
  effect,
  balance,
  busy,
  disabled,
  onBuy,
  isDesktop = false,
}: {
  offer: StoreOffer;
  title: string;
  label: string;
  effect: string | null;
  balance: number;
  busy: boolean;
  disabled: boolean;
  onBuy: () => void;
  isDesktop?: boolean;
}) {
  const { t, locale } = useI18n();
  const state = offerState(offer, balance);
  const missing = formatNumber(shortfall(offer.price, balance), locale);

  const actionLabel =
    state === 'sold'
      ? t('store.bought')
      : state === 'short'
        ? t('store.short', { amount: missing })
        : t('store.buy');

  return (
    <View style={[styles.card, isDesktop && styles.cardDesktop]}>
      <View style={styles.head}>
        <StoreItemIcon item={offer} size={isDesktop ? 34 : 32} />
        <AppText style={storeType.cardLabel} numberOfLines={1}>
          {label}
        </AppText>
      </View>

      <View style={styles.copy}>
        <AppText
          style={[storeType.cardTitle, isDesktop && storeType.cardTitleDesktop]}
          numberOfLines={2}
        >
          {title}
        </AppText>
        {effect ? (
          <AppText style={styles.effect} numberOfLines={2}>
            {effect}
          </AppText>
        ) : null}
      </View>

      <View style={styles.priceRow}>
        <Icon name="currency-protein-sm" size={16} color={storeColors.gold} strokeWidth={2} />
        <AppText style={storeType.price}>
          {formatNumber(offer.price, locale)}{' '}
          <AppText style={storeType.priceUnit}>{t('store.protein')}</AppText>
        </AppText>
      </View>

      <StoreActionButton
        label={actionLabel}
        accessibilityLabel={`${state === 'buy' ? t('store.buy') : actionLabel} ${title} ${label}`}
        onPress={state === 'buy' ? onBuy : undefined}
        disabled={state !== 'buy' || disabled || busy}
        loading={busy}
        fullWidth
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    backgroundColor: storeColors.card,
    borderWidth: 1,
    borderColor: storeColors.cardBorder,
    borderRadius: 15,
    padding: 12,
    gap: 8,
  },
  cardDesktop: {
    padding: 14,
    gap: 10,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  copy: {
    flexGrow: 1,
    gap: 3,
  },
  effect: {
    ...storeType.small,
    color: storeColors.dim,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
