import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { formatNumber } from '@/shared/i18n/format';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { supabase } from '@/shared/supabase/client';
import { layout } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon, type IconName } from '@/shared/ui/Icon';
import type { StoreActivation, StoreItem, StoreOffer, StoreSnapshot } from '../store';
import { formatCountdown, splitRows, storeSku } from '../lib/storePresentation';
import { storeColors, storeType } from '../lib/storeTheme';
import { StoreActionButton } from './StoreActionButton';
import { StoreInventoryItem } from './StoreInventoryItem';
import { StoreOfferCard } from './StoreOfferCard';

const MOBILE_GUTTER = 20;
const TABLET_GUTTER = 24;
const DESKTOP_GUTTER = 28;
const STORE_MAX_WIDTH = 1040;

type Notice =
  'purchased' | 'rerolled' | 'activated' | 'already_active' | 'changed' | 'short' | 'actionError';

type NoticeTone = 'success' | 'info' | 'warning' | 'danger';

export function StoreScreen() {
  const { t, locale } = useI18n();
  const { width } = useWindowDimensions();
  const isDesktop = width >= layout.desktopBreakpoint;
  const isTablet = width >= 768;
  const gutter = isDesktop ? DESKTOP_GUTTER : isTablet ? TABLET_GUTTER : MOBILE_GUTTER;
  const decorationColumns = isTablet ? 4 : 2;

  const [store, setStore] = useState<StoreSnapshot>();
  const [activations, setActivations] = useState<Record<string, StoreActivation>>({});
  const [activationError, setActivationError] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const [busy, setBusy] = useState<string>();
  const [now, setNow] = useState(() => Date.now());
  const action = useRef(false);

  const reload = useCallback(async (signal?: AbortSignal) => {
    try {
      const read = () => {
        const request = supabase?.rpc('get_my_store');
        return signal ? request?.abortSignal(signal) : request;
      };
      let result = await read();
      if (result?.error?.code === '40001' && !signal?.aborted) result = await read();
      if (signal?.aborted) return;
      if (!result || result.error || !result.data) throw new Error('Store unavailable');
      const request = supabase?.rpc('get_my_store_power_ups');
      const powerUps = await (signal ? request?.abortSignal(signal) : request);
      if (signal?.aborted) return;
      setActivationError(!powerUps || !!powerUps.error || !powerUps.data);
      setActivations((powerUps?.data ?? {}) as unknown as Record<string, StoreActivation>);
      setStore(result.data as unknown as StoreSnapshot);
      setNow(Date.now());
      setLoadError(false);
    } catch {
      if (!signal?.aborted) setLoadError(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      void reload(controller.signal);
      const resume = AppState.addEventListener('change', (state) => {
        if (state === 'active') void reload(controller.signal);
      });
      return () => {
        controller.abort();
        resume.remove();
      };
    }, [reload]),
  );

  useEffect(() => {
    if (!store || loadError) return;
    const refreshAt = Date.parse(store.refresh_at);
    const deadline = store.offers.length
      ? Math.min(refreshAt, Date.parse(store.expires_at))
      : refreshAt;
    const activeExpiry = Object.values(activations).find(
      (entry) => entry.status === 'boost_active',
    )?.expires_at;
    const remaining =
      Math.min(deadline, activeExpiry ? Date.parse(activeExpiry) : Infinity) - Date.now();
    const timer = setTimeout(
      () => {
        setStore(undefined);
        void reload();
      },
      Math.max(1000, remaining),
    );
    return () => clearTimeout(timer);
  }, [store, activations, loadError, reload]);

  useEffect(() => {
    if (!store || loadError) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [store, loadError]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  async function transact(item: StoreItem, operation: 'buy' | 'reroll' | 'activate') {
    if (action.current || !store || !supabase) return;
    action.current = true;
    setBusy(item.id);
    setNotice(undefined);
    try {
      const client = supabase;
      const run = () =>
        operation === 'reroll'
          ? client.rpc('reroll_store_quest', {
              p_inventory_id: item.id,
              p_local_date: store.local_date,
            })
          : operation === 'activate'
            ? client.rpc('activate_store_power_up', { p_inventory_id: item.id })
            : client.rpc('buy_store_offer', { p_offer_id: item.id });
      let result = await run();
      if (result.error?.code === '40001') result = await run();
      if (result.error || !result.data) throw new Error('Store action failed');
      const { status } = result.data as { status?: string };
      setNotice(
        status === 'purchased' ||
          status === 'rerolled' ||
          status === 'activated' ||
          status === 'already_active'
          ? status
          : status === 'insufficient_balance'
            ? 'short'
            : 'changed',
      );
    } catch {
      setNotice('actionError');
    } finally {
      await reload();
      setBusy(undefined);
      action.current = false;
    }
  }

  const number = (value: number) => formatNumber(value, locale);
  const charges = (value: number) =>
    t(value === 1 ? 'store.chargeOne' : 'store.chargeMany', { count: number(value) });
  const effect = (item: StoreItem) => {
    const sku = storeSku(item);
    const tier = ['common', 'rare', 'epic'].indexOf(item.rarity);
    if (sku === 'exp_boost') {
      return t('store.expEffect', {
        multiplier: [1.25, 1.5, 2][tier],
        hours: t('store.hours'),
      });
    }
    if (sku === 'streak_shield') {
      return t('store.shieldEffect', { days: tier + 1, label: t('store.extraDays') });
    }
    return item.charges ? charges(item.charges) : null;
  };
  const itemTitle = (item: StoreItem) => t(`store.${storeSku(item)}`);
  const itemName = (item: StoreItem) => `${itemTitle(item)} · ${t(`store.${item.rarity}`)}`;
  const offerLabel = (offer: StoreOffer) =>
    offer.kind === 'power_up' ? t('store.powerUpLabel') : t(`store.${offer.rarity}`);

  const noticeTone = (value: Notice): NoticeTone =>
    value === 'purchased' || value === 'rerolled' || value === 'activated'
      ? 'success'
      : value === 'short'
        ? 'warning'
        : value === 'actionError'
          ? 'danger'
          : 'info';
  const noticeBody = (value: Notice) =>
    value === 'short' ? t('store.shortNotice') : t(`store.${value}`);

  const powerUps = store?.offers.filter((offer) => offer.kind === 'power_up') ?? [];
  const decorations = store?.offers.filter((offer) => offer.kind === 'decoration') ?? [];

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.inner,
            {
              paddingHorizontal: gutter,
              maxWidth: STORE_MAX_WIDTH + gutter * 2,
            },
          ]}
        >
          <View style={styles.hero}>
            <AppText style={storeType.eyebrow}>{t('store.eyebrow')}</AppText>
            <AppText
              accessibilityRole="header"
              style={[storeType.title, isDesktop && storeType.titleDesktop]}
            >
              {t('store.title')}
            </AppText>
            <AppText style={[storeType.subtitle, isDesktop && styles.subtitleDesktop]}>
              {t('store.subtitle')}
            </AppText>
          </View>

          {!store && !loadError ? (
            <View style={styles.stateCard} accessibilityLiveRegion="polite">
              <ActivityIndicator color={storeColors.accent} />
              <AppText style={storeType.body}>{t('store.loading')}</AppText>
            </View>
          ) : null}

          {loadError ? (
            <StoreNotice
              tone="danger"
              body={t('store.error')}
              actionLabel={t('store.retry')}
              onAction={() => void reload()}
            />
          ) : null}

          {store ? (
            <>
              <View style={[styles.balance, isTablet && styles.balanceCard]}>
                <View style={styles.balanceGroup}>
                  <AppText style={storeType.label}>{t('store.balance')}</AppText>
                  <View style={styles.balanceValueRow}>
                    <Icon name="currency-protein-sm" size={16} color={storeColors.gold} strokeWidth={2} />
                    <AppText style={storeType.balanceValue}>
                      {number(store.protein_balance)}
                    </AppText>
                    <AppText style={styles.balanceUnit}>{t('store.protein')}</AppText>
                  </View>
                </View>
                <View style={[styles.balanceGroup, styles.balanceRight]}>
                  <AppText style={storeType.label}>{t('store.refreshIn')}</AppText>
                  <View style={styles.balanceValueRow}>
                    <Icon name="clock" size={14} color={storeColors.muted} strokeWidth={2} />
                    <AppText style={storeType.countdown}>
                      {formatCountdown(store.refresh_at, now)}
                    </AppText>
                  </View>
                </View>
              </View>

              <View style={styles.sections}>
                <View style={styles.section}>
                  <SectionHeader
                    title={t('store.power_up')}
                    meta={isDesktop ? t('store.slots', { count: powerUps.length }) : undefined}
                    isDesktop={isDesktop}
                  />
                  {powerUps.length ? (
                    <View style={styles.grid}>
                      {splitRows(powerUps, 2).map((row, rowIndex) => (
                        <View key={rowIndex} style={styles.gridRow}>
                          {row.map((offer) => (
                            <StoreOfferCard
                              key={offer.id}
                              offer={offer}
                              title={itemTitle(offer)}
                              label={offerLabel(offer)}
                              effect={effect(offer)}
                              balance={store.protein_balance}
                              busy={busy === offer.id}
                              disabled={!!busy || loadError}
                              onBuy={() => void transact(offer, 'buy')}
                              isDesktop={isDesktop}
                            />
                          ))}
                          {Array.from({ length: 2 - row.length }).map((_, index) => (
                            <View key={`power-up-spacer-${index}`} style={styles.gridSpacer} />
                          ))}
                        </View>
                      ))}
                    </View>
                  ) : (
                    <EmptyBlock text={t('store.empty')} />
                  )}
                </View>

                <View style={styles.section}>
                  <SectionHeader
                    title={t('store.decoration')}
                    meta={t('store.rarityMeta')}
                    isDesktop={isDesktop}
                  />
                  {decorations.length ? (
                    <View style={styles.grid}>
                      {splitRows(decorations, decorationColumns).map((row, rowIndex) => (
                        <View key={rowIndex} style={styles.gridRow}>
                          {row.map((offer) => (
                            <StoreOfferCard
                              key={offer.id}
                              offer={offer}
                              title={itemTitle(offer)}
                              label={offerLabel(offer)}
                              effect={effect(offer)}
                              balance={store.protein_balance}
                              busy={busy === offer.id}
                              disabled={!!busy || loadError}
                              onBuy={() => void transact(offer, 'buy')}
                              isDesktop={isDesktop}
                            />
                          ))}
                          {Array.from({ length: decorationColumns - row.length }).map(
                            (_, index) => (
                              <View key={`decoration-spacer-${index}`} style={styles.gridSpacer} />
                            ),
                          )}
                        </View>
                      ))}
                    </View>
                  ) : (
                    <EmptyBlock text={t('store.empty')} />
                  )}
                </View>

                <View style={styles.footerNote}>
                  <AppText style={storeType.small}>{t('store.footer')}</AppText>
                </View>

                <View style={styles.section}>
                  <SectionHeader title={t('store.inventory')} isDesktop={isDesktop} />
                  {store.light_quest || !store.can_reroll ? (
                    <View style={styles.inventoryNote}>
                      {store.light_quest ? (
                        <AppText style={storeType.body}>
                          {t('store.lightQuest', { name: t(`store.${store.light_quest}`) })}
                        </AppText>
                      ) : null}
                      {!store.can_reroll ? (
                        <AppText style={storeType.small}>{t('store.unavailable')}</AppText>
                      ) : null}
                    </View>
                  ) : null}
                  {activationError ? (
                    <StoreNotice
                      tone="danger"
                      body={t('store.activationError')}
                      actionLabel={t('store.retry')}
                      onAction={() => void reload()}
                    />
                  ) : null}
                  {!store.inventory.length ? (
                    <EmptyBlock text={t('store.noItems')} />
                  ) : (
                    <View style={styles.inventoryList}>
                      {store.inventory.map((item) => (
                        <StoreInventoryItem
                          key={item.id}
                          item={item}
                          title={itemName(item)}
                          effect={effect(item)}
                          activation={activations[item.id]}
                          activationError={activationError}
                          canReroll={store.can_reroll}
                          busy={busy === item.id}
                          disabled={!!busy || loadError}
                          isDesktop={isDesktop}
                          onAction={(operation) => void transact(item, operation)}
                        />
                      ))}
                    </View>
                  )}
                </View>
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>

      {notice ? (
        <View pointerEvents="box-none" style={[styles.toastLayer, { paddingHorizontal: gutter }]}>
          <View style={styles.toast}>
            <StoreNotice
              tone={noticeTone(notice)}
              body={noticeBody(notice)}
              style={styles.toastNotice}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function SectionHeader({
  title,
  meta,
  isDesktop,
}: {
  title: string;
  meta?: string;
  isDesktop: boolean;
}) {
  return (
    <View style={styles.sectionHeader}>
      <AppText
        accessibilityRole="header"
        style={[storeType.sectionTitle, isDesktop && storeType.sectionTitleDesktop]}
      >
        {title}
      </AppText>
      {meta ? (
        <AppText
          style={[storeType.sectionMeta, isDesktop && storeType.sectionMetaDesktop]}
          numberOfLines={1}
        >
          {meta}
        </AppText>
      ) : null}
    </View>
  );
}

function EmptyBlock({ text }: { text: string }) {
  return (
    <View style={styles.stateCard}>
      <AppText style={storeType.body}>{text}</AppText>
    </View>
  );
}

function StoreNotice({
  tone,
  body,
  actionLabel,
  onAction,
  style,
}: {
  tone: NoticeTone;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const palettes = {
    success: {
      background: storeColors.successBg,
      border: storeColors.successBorder,
      foreground: storeColors.success,
      icon: 'check-circle',
    },
    info: {
      background: storeColors.infoBg,
      border: storeColors.infoBorder,
      foreground: storeColors.muted,
      icon: 'info',
    },
    warning: {
      background: storeColors.warningBg,
      border: storeColors.warningBorder,
      foreground: storeColors.warning,
      icon: 'warning',
    },
    danger: {
      background: storeColors.dangerBg,
      border: storeColors.dangerBorder,
      foreground: storeColors.danger,
      icon: 'x-circle',
    },
  } as const satisfies Record<
    NoticeTone,
    { background: string; border: string; foreground: string; icon: IconName }
  >;
  const palette = palettes[tone];

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        { backgroundColor: palette.background, borderColor: palette.border },
        style,
      ]}
    >
      <Icon name={palette.icon} size={18} color={palette.foreground} strokeWidth={2} />
      <View style={styles.noticeBody}>
        <AppText style={[storeType.small, { color: palette.foreground }]}>{body}</AppText>
        {actionLabel && onAction ? (
          <StoreActionButton
            label={actionLabel}
            onPress={onAction}
            variant="secondary"
            style={styles.noticeAction}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: storeColors.bg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: 24,
    paddingBottom: 48,
  },
  hero: {
    gap: 4,
  },
  subtitleDesktop: {
    fontSize: 14,
    lineHeight: 20,
  },
  balance: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  balanceCard: {
    backgroundColor: storeColors.balance,
    borderWidth: 1,
    borderColor: storeColors.balanceBorder,
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 20,
    alignItems: 'center',
  },
  balanceGroup: {
    gap: 3,
    minWidth: 0,
  },
  balanceRight: {
    alignItems: 'flex-end',
  },
  balanceValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  balanceUnit: {
    ...storeType.body,
    fontSize: 12,
    lineHeight: 16,
  },
  sections: {
    marginTop: 24,
    gap: 28,
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  grid: {
    gap: 10,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  gridSpacer: {
    flex: 1,
  },
  footerNote: {
    backgroundColor: storeColors.raised,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inventoryNote: {
    backgroundColor: storeColors.card,
    borderWidth: 1,
    borderColor: storeColors.cardBorder,
    borderRadius: 15,
    padding: 14,
    gap: 4,
  },
  inventoryList: {
    gap: 10,
  },
  stateCard: {
    backgroundColor: storeColors.card,
    borderWidth: 1,
    borderColor: storeColors.cardBorder,
    borderRadius: 15,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  notice: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  noticeBody: {
    flex: 1,
    gap: 2,
  },
  noticeAction: {
    alignSelf: 'flex-start',
  },
  toastLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 16,
    alignItems: 'center',
  },
  toast: {
    width: '100%',
    maxWidth: 520,
  },
  toastNotice: {
    marginTop: 0,
  },
});
