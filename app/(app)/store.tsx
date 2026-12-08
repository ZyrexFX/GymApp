import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';

import {
  offerState,
  type StoreItem,
  type StoreOffer,
  type StoreSnapshot,
} from '@/features/store/store';
import { formatDate, formatNumber } from '@/shared/i18n/format';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { supabase } from '@/shared/supabase/client';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Screen } from '@/shared/ui/Screen';

const copy = {
  id: {
    title: 'Toko',
    balance: 'Saldo Protein',
    daily: 'Penawaran harian',
    power_up: 'Power-up',
    decoration: 'Dekorasi',
    inventory: 'Koleksi',
    empty: 'Belum ada stok.',
    noItems: 'Belum ada item yang dimiliki.',
    loading: 'Memuat toko…',
    error: 'Toko tidak bisa dimuat. Coba lagi.',
    retry: 'Muat ulang',
    sold: 'Terjual',
    short: 'Protein tidak cukup',
    buy: 'Beli',
    use: 'Ganti quest ringan',
    charge: 'charge',
    unavailable: 'Tidak ada quest ringan yang bisa diganti hari ini.',
    purchased: 'Item masuk ke koleksi.',
    rerolled: 'Quest ringan diganti.',
    changed: 'Penawaran atau quest berubah. Toko sudah diperbarui.',
    actionError: 'Aksi tidak terkonfirmasi. Muat ulang untuk melihat status terbaru.',
    reset: 'Penawaran berganti tengah malam waktu profil.',
    light_cardio: 'Cardio 10 menit',
    light_weigh_in: 'Catat berat badan',
    common: 'Umum',
    rare: 'Langka',
    epic: 'Epik',
    quest_reroll: 'Quest Reroll',
    exp_boost: 'EXP Boost',
    streak_shield: 'Streak Shield',
    activate: 'Aktifkan',
    equip: 'Pasang',
    activated: 'Power-up siap digunakan.',
    already_active: 'Power-up jenis ini sudah aktif.',
    activationError: 'Status power-up tidak bisa dimuat. Muat ulang untuk mengaktifkan item.',
    boost_active: 'Aktif hingga',
    shield_equipped: 'Terpasang',
    spent: 'Sudah digunakan',
    hours: 'jam',
    extraDays: 'hari toleransi tambahan',
    frame: 'Bingkai avatar',
    banner: 'Banner',
    sticker: 'Stiker',
    name_color: 'Warna nama',
    background: 'Efek latar',
  },
  en: {
    title: 'Store',
    balance: 'Protein balance',
    daily: 'Daily offers',
    power_up: 'Power-ups',
    decoration: 'Decorations',
    inventory: 'Inventory',
    empty: 'No stock available.',
    noItems: 'You do not own any items yet.',
    loading: 'Loading store…',
    error: 'Could not load the store. Try again.',
    retry: 'Reload store',
    sold: 'Sold',
    short: 'Not enough Protein',
    buy: 'Buy',
    use: 'Reroll light quest',
    charge: 'charges',
    unavailable: 'No light quest can be rerolled today.',
    purchased: 'Item added to inventory.',
    rerolled: 'Light quest replaced.',
    changed: 'The offer or quest changed. The store is up to date.',
    actionError: 'Action not confirmed. Reload to see the latest status.',
    reset: 'Offers refresh at midnight in your profile time zone.',
    light_cardio: 'Do 10 minutes of cardio',
    light_weigh_in: 'Log your weight',
    common: 'Common',
    rare: 'Rare',
    epic: 'Epic',
    quest_reroll: 'Quest Reroll',
    exp_boost: 'EXP Boost',
    streak_shield: 'Streak Shield',
    activate: 'Activate',
    equip: 'Equip',
    activated: 'Power-up ready to use.',
    already_active: 'A power-up of this type is already active.',
    activationError: 'Could not load power-up status. Reload to activate an item.',
    boost_active: 'Active until',
    shield_equipped: 'Equipped',
    spent: 'Used',
    hours: 'hours',
    extraDays: 'extra grace days',
    frame: 'Avatar frame',
    banner: 'Banner',
    sticker: 'Sticker',
    name_color: 'Name color',
    background: 'Background effect',
  },
};

type Notice =
  'purchased' | 'rerolled' | 'activated' | 'already_active' | 'changed' | 'short' | 'actionError';
type Activation = {
  status: 'boost_active' | 'shield_equipped' | 'spent';
  expires_at: string | null;
};

export default function StoreScreen() {
  const { locale } = useI18n();
  const text = copy[locale];
  const [store, setStore] = useState<StoreSnapshot>();
  const [activations, setActivations] = useState<Record<string, Activation>>({});
  const [activationError, setActivationError] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const [busy, setBusy] = useState<string>();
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
      setActivations((powerUps?.data ?? {}) as unknown as Record<string, Activation>);
      setStore(result.data as unknown as StoreSnapshot);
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
  const charges = (value: number) => `${number(value)} ${value === 1 ? 'charge' : text.charge}`;
  const effect = (item: StoreItem) => {
    const tier = ['common', 'rare', 'epic'].indexOf(item.rarity);
    if (item.sku.startsWith('exp_boost_'))
      return `×${number([1.25, 1.5, 2][tier])} EXP · 24 ${text.hours}`;
    if (item.sku.startsWith('streak_shield_')) return `+${tier + 1} ${text.extraDays}`;
    return item.charges ? charges(item.charges) : null;
  };
  const name = (item: StoreItem) => {
    const key = item.sku.replace(/_(common|rare|epic)$/, '') as keyof typeof text;
    return `${text[key] ?? item.sku} · ${text[item.rarity]}`;
  };

  function offerRow(offer: StoreOffer, balance: number) {
    const state = offerState(offer, balance);
    const description = effect(offer);
    return (
      <View key={offer.id} style={styles.row}>
        <View style={styles.details}>
          <AppText variant="smallStrong">{name(offer)}</AppText>
          <AppText tone="muted">
            {number(offer.price)} Protein
            {description ? ` · ${description}` : ''}
          </AppText>
          {state !== 'buy' && (
            <AppText tone="muted">{state === 'sold' ? text.sold : text.short}</AppText>
          )}
        </View>
        {state === 'buy' && (
          <Button
            label={`${text.buy} ${name(offer)}`}
            onPress={() => void transact(offer, 'buy')}
            disabled={!!busy || loadError}
            loading={busy === offer.id}
          />
        )}
      </View>
    );
  }

  return (
    <Screen>
      <View style={styles.heading}>
        <AppText accessibilityRole="header" variant="h1">
          {text.title}
        </AppText>
        {store && (
          <AppText variant="smallStrong" tone="accent">
            {text.balance}: {number(store.protein_balance)}
          </AppText>
        )}
      </View>
      {!store && !loadError && (
        <View style={styles.heading}>
          <ActivityIndicator color={colors.primary} />
          <AppText accessibilityLiveRegion="polite">{text.loading}</AppText>
        </View>
      )}
      {loadError && (
        <View style={styles.group}>
          <AppText accessibilityRole="alert" tone="danger">
            {text.error}
          </AppText>
          <Button label={text.retry} onPress={() => void reload()} />
        </View>
      )}
      {notice && (
        <AppText
          accessibilityLiveRegion="polite"
          tone={notice === 'actionError' ? 'danger' : 'default'}
        >
          {text[notice]}
        </AppText>
      )}
      {store && (
        <>
          <View style={styles.group}>
            <AppText accessibilityRole="header" variant="h2">
              {text.daily}
            </AppText>
            <AppText tone="muted">{text.reset}</AppText>
          </View>
          {(['power_up', 'decoration'] as const).map((kind) => {
            const offers = store.offers.filter((offer) => offer.kind === kind);
            return (
              <Card key={kind} style={styles.group}>
                <AppText accessibilityRole="header" variant="h3">
                  {text[kind]}
                </AppText>
                {offers.length ? (
                  offers.map((offer) => offerRow(offer, store.protein_balance))
                ) : (
                  <AppText tone="muted">{text.empty}</AppText>
                )}
              </Card>
            );
          })}
          <Card style={styles.group}>
            <AppText accessibilityRole="header" variant="h2">
              {text.inventory}
            </AppText>
            {store.light_quest && <AppText tone="muted">{text[store.light_quest]}</AppText>}
            {!store.can_reroll && <AppText tone="muted">{text.unavailable}</AppText>}
            {!store.inventory.length && <AppText tone="muted">{text.noItems}</AppText>}
            {activationError && (
              <>
                <AppText accessibilityRole="alert" tone="danger">
                  {text.activationError}
                </AppText>
                <Button label={text.retry} onPress={() => void reload()} disabled={!!busy} />
              </>
            )}
            {store.inventory.map((item) => {
              const activation = activations[item.id];
              const shield = item.sku.startsWith('streak_shield_');
              const boost = item.sku.startsWith('exp_boost_');
              return (
                <View key={item.id} style={styles.row}>
                  <View style={styles.details}>
                    <AppText variant="smallStrong">{name(item)}</AppText>
                    {item.kind === 'power_up' && (
                      <AppText tone="muted">{effect(item) ?? charges(item.charges)}</AppText>
                    )}
                    {activation && (
                      <AppText tone="muted">
                        {text[activation.status]}
                        {activation.status === 'boost_active' &&
                          activation.expires_at &&
                          ` ${formatDate(activation.expires_at, locale, { dateStyle: 'medium', timeStyle: 'short' })}`}
                      </AppText>
                    )}
                  </View>
                  {item.kind === 'power_up' && item.charges > 0 && store.can_reroll && (
                    <Button
                      label={`${text.use} (${text[item.rarity]})`}
                      variant="secondary"
                      onPress={() => void transact(item, 'reroll')}
                      disabled={!!busy || loadError}
                      loading={busy === item.id}
                    />
                  )}
                  {(shield || boost) && !activation && !activationError && (
                    <Button
                      label={`${shield ? text.equip : text.activate} ${name(item)}`}
                      variant="secondary"
                      onPress={() => void transact(item, 'activate')}
                      disabled={!!busy || loadError}
                      loading={busy === item.id}
                    />
                  )}
                </View>
              );
            })}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  group: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  details: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
});
