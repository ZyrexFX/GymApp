import { Pressable, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { focusRing } from '@/shared/ui/styles';
import {
  itemLabel,
  ownedDecorationCount,
  type CosmeticSlot,
  type ProfileItem,
} from '../lib/profileItems';

type Props = {
  items: ProfileItem[] | null;
  loading: boolean;
  error: boolean;
  cosmetics: Record<string, string>;
  onOpenSlot: (slot: CosmeticSlot, openerId: string) => void;
  onOpenAll: (openerId: string) => void;
  onRetry: () => void;
  onOpenStore: () => void;
};

const featured: { slot: CosmeticSlot; icon: IconName }[] = [
  { slot: 'frame', icon: 'image-plus' },
  { slot: 'banner', icon: 'flag' },
  { slot: 'title', icon: 'star' },
];

export function ProfileDecorationsCard({
  items,
  loading,
  error,
  cosmetics,
  onOpenSlot,
  onOpenAll,
  onRetry,
  onOpenStore,
}: Props) {
  const { t, locale } = useI18n();
  const owned = ownedDecorationCount(items ?? []);
  const loaded = items !== null;

  return (
    <Card style={styles.card}>
      <SectionHeader
        title={t('profile.decorations.title')}
        action={<Badge label={t('profile.decorations.owned', { count: owned })} tone="primary" />}
      />

      {!loaded && loading ? (
        <AppText variant="small" tone="dim" accessibilityLiveRegion="polite">
          {t('profile.decorations.loading')}
        </AppText>
      ) : null}

      {!loaded && error ? (
        <>
          <InlineNotice tone="danger" body={t('profile.decorations.error')} />
          <Button
            label={t('common.retry')}
            variant="secondary"
            size="sm"
            onPress={onRetry}
          />
        </>
      ) : null}

      {loaded && items.length === 0 ? (
        <View style={styles.empty}>
          <AppText variant="smallStrong">{t('profile.decorations.empty')}</AppText>
          <AppText variant="small">{t('profile.decorations.emptyBody')}</AppText>
          <Button
            label={t('profile.decorations.openStore')}
            variant="secondary"
            size="sm"
            onPress={onOpenStore}
          />
        </View>
      ) : null}

      {loaded ? (
        <View style={styles.rows}>
          {featured.map(({ slot, icon }) => (
            <SlotRow
              key={slot}
              slot={slot}
              icon={icon}
              value={
                cosmetics[slot]
                  ? itemLabel(slot, cosmetics[slot], locale)
                  : t('profile.decorations.notEquipped')
              }
              equipped={Boolean(cosmetics[slot])}
              onPress={() => onOpenSlot(slot, `profile-open-${slot}`)}
            />
          ))}
          <SlotRow
            slot="all"
            icon="profile"
            value={t('profile.decorations.all')}
            equipped={false}
            showStatus={false}
            onPress={() => onOpenAll('profile-open-all')}
          />
        </View>
      ) : null}
    </Card>
  );
}

function SlotRow({
  slot,
  icon,
  value,
  equipped,
  showStatus = true,
  onPress,
}: {
  slot: string;
  icon: IconName;
  value: string;
  equipped: boolean;
  showStatus?: boolean;
  onPress: () => void;
}) {
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);
  const slotLabel = slot === 'all' ? t('profile.decorations.all') : t(`profile.slots.${slot}`);
  const action = slot === 'all'
    ? t('profile.decorations.all')
    : equipped
      ? t('profile.decorations.change')
      : t('profile.decorations.equip');

  return (
    <Pressable
      nativeID={`profile-open-${slot}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        slot === 'all'
          ? `${slotLabel}. ${value}`
          : `${slotLabel}: ${value}. ${action}`
      }
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.surfaceSunken },
        focused ? focusRing : null,
      ]}
    >
      <View style={styles.iconBox}>
        <Icon name={icon} size={18} color={colors.primary} strokeWidth={2} />
      </View>
      <View style={styles.rowText}>
        {slot === 'all' ? (
          <AppText variant="smallStrong">{value}</AppText>
        ) : (
          <>
            <AppText variant="tiny" tone="dim" uppercase numberOfLines={1}>
              {slotLabel}
            </AppText>
            <AppText variant="smallStrong" numberOfLines={1}>
              {value}
            </AppText>
          </>
        )}
      </View>
      {showStatus ? (
        equipped ? (
          <Badge label={t('profile.decorations.equipped')} tone="primary" />
        ) : (
          <AppText variant="smallStrong" tone="primary">
            {t('profile.decorations.equip')}
          </AppText>
        )
      ) : null}
      <Icon name="arrow-right" size={16} color={colors.textDim} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  rows: {
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.limeSurface,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  empty: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
});
