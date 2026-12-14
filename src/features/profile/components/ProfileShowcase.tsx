import { Pressable, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { achievementName } from '@/features/profile/i18n/achievements';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { focusRing } from '@/shared/ui/styles';
import {
  achievementSlots,
  type AchievementSlot,
  type ProfileItem,
} from '../lib/profileItems';

type Props = {
  items: ProfileItem[] | null;
  cosmetics: Record<string, string>;
  loading: boolean;
  onOpenSlot: (slot: AchievementSlot, openerId: string) => void;
};

export function ProfileShowcase({ items, cosmetics, loading, onOpenSlot }: Props) {
  const { t, locale } = useI18n();
  const equippedCount = achievementSlots.filter((slot) => cosmetics[slot]).length;
  const earned = (items ?? []).some((item) => item.kind === 'achievement');
  const ready = items !== null;

  return (
    <Card style={styles.card}>
      <SectionHeader
        title={t('profile.showcase.title')}
        action={
          <Badge
            label={t('profile.showcase.count', { count: equippedCount })}
            tone="primary"
          />
        }
      />

      {!ready && loading ? (
        <AppText variant="small" tone="dim" accessibilityLiveRegion="polite">
          {t('profile.showcase.loading')}
        </AppText>
      ) : null}

      {ready || !loading ? (
        <View style={styles.grid}>
          {[0, 1].map((row) => (
            <View key={row} style={styles.row}>
              {achievementSlots.slice(row * 3, row * 3 + 3).map((slot, index) => {
                const item = cosmetics[slot];
                const slotNumber = row * 3 + index + 1;
                return (
                  <ShowcaseCell
                    key={slot}
                    slot={slot}
                    slotNumber={slotNumber}
                    achievement={item ? achievementName(item, locale) : null}
                    onPress={() => onOpenSlot(slot, `profile-showcase-${slot}`)}
                  />
                );
              })}
            </View>
          ))}
        </View>
      ) : null}

      {ready && !earned ? (
        <AppText variant="small" tone="muted">
          {t('profile.showcase.none')}
        </AppText>
      ) : null}
    </Card>
  );
}

function ShowcaseCell({
  slot,
  slotNumber,
  achievement,
  onPress,
}: {
  slot: AchievementSlot;
  slotNumber: number;
  achievement: string | null;
  onPress: () => void;
}) {
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);
  const slotLabel = t('profile.slots.achievement', { slot: slotNumber });

  return (
    <Pressable
      nativeID={`profile-showcase-${slot}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        achievement
          ? `${slotLabel}: ${achievement}. ${t('profile.decorations.change')}`
          : `${slotLabel}: ${t('profile.showcase.empty')}`
      }
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.cell,
        achievement && styles.cellFilled,
        pressed && { backgroundColor: colors.surfaceRaised },
        focused ? focusRing : null,
      ]}
    >
      <Icon
        name={achievement ? 'trophy' : 'plus'}
        size={achievement ? 22 : 18}
        color={achievement ? colors.primary : colors.textDim}
        strokeWidth={2}
      />
      <AppText
        variant="tiny"
        tone={achievement ? 'default' : 'dim'}
        align="center"
        numberOfLines={2}
        style={achievement ? styles.cellLabel : undefined}
      >
        {achievement ?? t('profile.showcase.empty')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  grid: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  cell: {
    flex: 1,
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.limeSurfaceSoft,
  },
  cellFilled: {
    borderStyle: 'solid',
    borderColor: 'rgba(216, 251, 103, 0.32)',
    backgroundColor: colors.limeSurface,
  },
  cellLabel: {
    color: colors.text,
    lineHeight: 15,
  },
});
