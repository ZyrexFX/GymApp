import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { achievementKeys, achievementName } from '@/features/profile/i18n/achievements';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { focusRing } from '@/shared/ui/styles';
import { useDialogFocus } from '../hooks/useDialogFocus';
import {
  achievementState,
  achievementSlots,
  cosmeticSlots,
  itemsForSlot,
  itemLabel,
  slotKind,
  type AchievementSlot,
  type CosmeticSlot,
  type ProfileItem,
} from '../lib/profileItems';

export type PickerView =
  | { kind: 'hub' }
  | { kind: 'slot'; slot: CosmeticSlot }
  | { kind: 'achievement'; slot: AchievementSlot };

type Props = {
  visible: boolean;
  view: PickerView;
  items: ProfileItem[];
  cosmetics: Record<string, string>;
  busy: boolean;
  error: string | null;
  openerId: string | null;
  onClose: () => void;
  onBack: () => void;
  onOpenSlot: (slot: CosmeticSlot) => void;
  onSelect: (slot: CosmeticSlot | AchievementSlot, item: string | null) => void;
  onOpenStore: () => void;
};

const CONTENT_ID = 'profile-dialog-body';

export function ProfilePickerDialog({
  visible,
  view,
  items,
  cosmetics,
  busy,
  error,
  openerId,
  onClose,
  onBack,
  onOpenSlot,
  onSelect,
  onOpenStore,
}: Props) {
  const { t, locale } = useI18n();

  const viewKey = view.kind === 'hub' ? 'hub' : `${view.kind}-${view.slot}`;

  useDialogFocus({
    visible,
    viewKey,
    openerId,
    contentId: CONTENT_ID,
    onEscape: onClose,
  });

  const title =
    view.kind === 'hub'
      ? t('profile.decorations.all')
      : view.kind === 'slot'
        ? t('profile.picker.choose', { slot: t(`profile.slots.${view.slot}`) })
        : t('profile.picker.choose', {
            slot: t('profile.slots.achievement', {
              slot: achievementSlots.indexOf(view.slot) + 1,
            }),
          });

  return (
    <Dialog
      visible={visible}
      title={title}
      onClose={onClose}
      dismissible={!busy}
      footer={
        <Button
          label={t('common.close')}
          variant="secondary"
          size="sm"
          onPress={onClose}
          disabled={busy}
        />
      }
    >
      <View style={styles.body}>
        {view.kind !== 'hub' ? (
          <BackRow label={t('profile.picker.back')} onPress={onBack} disabled={busy} />
        ) : null}

        {busy ? (
          <AppText variant="small" tone="primary" accessibilityLiveRegion="polite">
            {t('profile.picker.saving')}
          </AppText>
        ) : null}

        {error ? <InlineNotice tone="danger" body={error} /> : null}

        <ScrollView
          nativeID={CONTENT_ID}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {view.kind === 'hub' ? (
            <HubList
              items={items}
              cosmetics={cosmetics}
              busy={busy}
              onOpenSlot={onOpenSlot}
            />
          ) : view.kind === 'slot' ? (
            <SlotList
              slot={view.slot}
              items={items}
              cosmetics={cosmetics}
              busy={busy}
              locale={locale}
              onSelect={onSelect}
              onOpenStore={onOpenStore}
            />
          ) : (
            <AchievementList
              slot={view.slot}
              items={items}
              cosmetics={cosmetics}
              busy={busy}
              onSelect={onSelect}
            />
          )}
        </ScrollView>
      </View>
    </Dialog>
  );
}

function HubList({
  items,
  cosmetics,
  busy,
  onOpenSlot,
}: {
  items: ProfileItem[];
  cosmetics: Record<string, string>;
  busy: boolean;
  onOpenSlot: (slot: CosmeticSlot) => void;
}) {
  const { t, locale } = useI18n();

  return (
    <View style={styles.list}>
      {cosmeticSlots.map((slot) => {
        const item = cosmetics[slot];
        const value = item
          ? itemLabel(slotKind(slot), item, locale)
          : t('profile.decorations.notEquipped');
        return (
          <PickerRow
            key={slot}
            label={t(`profile.slots.${slot}`)}
            value={value}
            disabled={busy}
            onPress={() => onOpenSlot(slot)}
            accessibilityLabel={`${t(`profile.slots.${slot}`)}: ${value}. ${t(
              'profile.decorations.change',
            )}`}
          />
        );
      })}
    </View>
  );
}

function SlotList({
  slot,
  items,
  cosmetics,
  busy,
  locale,
  onSelect,
  onOpenStore,
}: {
  slot: CosmeticSlot;
  items: ProfileItem[];
  cosmetics: Record<string, string>;
  busy: boolean;
  locale: 'id' | 'en';
  onSelect: (slot: CosmeticSlot, item: string | null) => void;
  onOpenStore: () => void;
}) {
  const { t } = useI18n();
  const kind = slotKind(slot);
  const options = itemsForSlot(items, slot);
  const current = cosmetics[slot];

  return (
    <View style={styles.list}>
      {current ? (
        <Button
          label={t('profile.picker.removeCurrent', { slot: t(`profile.slots.${slot}`) })}
          variant="ghost"
          size="sm"
          disabled={busy}
          onPress={() => onSelect(slot, null)}
        />
      ) : null}

      {options.length === 0 ? (
        <View style={styles.empty}>
          <AppText variant="small" tone="muted">
            {t('profile.items.empty', { kind: t(`profile.items.kind.${kind}`) })}
          </AppText>
          {kind !== 'title' ? (
            <Button
              label={t('profile.decorations.openStore')}
              variant="secondary"
              size="sm"
              onPress={onOpenStore}
            />
          ) : null}
        </View>
      ) : (
        options.map(({ item }) => {
          const equipped = current === item;
          const label = itemLabel(kind, item, locale);
          return (
            <PickerRow
              key={item}
              label={label}
              value={equipped ? t('profile.decorations.equipped') : t('profile.decorations.equip')}
              disabled={busy || equipped}
              badge={equipped}
              onPress={() => onSelect(slot, item)}
              accessibilityLabel={`${label}. ${t(
                equipped ? 'profile.decorations.equipped' : 'profile.decorations.equip',
              )}`}
            />
          );
        })
      )}
    </View>
  );
}

function AchievementList({
  slot,
  items,
  cosmetics,
  busy,
  onSelect,
}: {
  slot: AchievementSlot;
  items: ProfileItem[];
  cosmetics: Record<string, string>;
  busy: boolean;
  onSelect: (slot: AchievementSlot, item: string | null) => void;
}) {
  const { t, locale } = useI18n();
  const current = cosmetics[slot];

  return (
    <View style={styles.list}>
      {current ? (
        <Button
          label={t('profile.picker.removeCurrent', {
            slot: t('profile.slots.achievement', { slot: achievementSlots.indexOf(slot) + 1 }),
          })}
          variant="ghost"
          size="sm"
          disabled={busy}
          onPress={() => onSelect(slot, null)}
        />
      ) : null}

      {achievementKeys.map((key) => {
        const state = achievementState(key, items, cosmetics, slot);
        const name = achievementName(key, locale);
        const otherSlot = achievementSlots.find(
          (candidate) => candidate !== slot && cosmetics[candidate] === key,
        );
        const value =
          state === 'equipped'
            ? t('profile.decorations.equipped')
            : state === 'in-other-slot'
              ? t('profile.showcase.inSlot', {
                  slot: otherSlot ? achievementSlots.indexOf(otherSlot) + 1 : '',
                })
              : state === 'not-earned'
                ? t('profile.showcase.notEarned')
                : t('profile.decorations.equip');

        return (
          <PickerRow
            key={key}
            label={name}
            value={value}
            disabled={busy || state !== 'available'}
            badge={state === 'equipped'}
            onPress={() => onSelect(slot, key)}
            accessibilityLabel={`${name}. ${
              state === 'not-earned' ? t('profile.showcase.notEarned') : value
            }`}
          />
        );
      })}
    </View>
  );
}

function BackRow({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.back,
        pressed && { backgroundColor: colors.surfaceSunken },
        focused ? focusRing : null,
      ]}
    >
      <Icon name="arrow-left" size={16} color={colors.primary} strokeWidth={2} />
      <AppText variant="smallStrong" tone="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

function PickerRow({
  label,
  value,
  disabled,
  badge,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  value: string;
  disabled: boolean;
  badge?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.row,
        pressed && !disabled && { backgroundColor: colors.surfaceSunken },
        focused ? focusRing : null,
        disabled && styles.rowDisabled,
      ]}
    >
      <AppText variant="smallStrong" numberOfLines={1} style={styles.rowLabel}>
        {label}
      </AppText>
      {badge ? (
        <Badge label={value} tone="primary" />
      ) : (
        <AppText variant="tiny" tone={disabled ? 'dim' : 'primary'}>
          {value}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.sm,
  },
  scroll: {
    maxHeight: 380,
  },
  scrollContent: {
    paddingBottom: spacing.xs,
  },
  list: {
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  rowDisabled: {
    opacity: 0.6,
  },
  rowLabel: {
    flex: 1,
    minWidth: 0,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.sm,
  },
  empty: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
});
