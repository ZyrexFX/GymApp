import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import { useState } from 'react';

import type { ProfileCardProps, RankTier } from '@/contracts';
import { achievementName } from '@/features/profile/i18n/achievements';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Avatar } from '@/shared/ui/Avatar';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { focusRing } from '@/shared/ui/styles';

const tierColors: Record<string, string> = {
  Unranked: colors.textDim,
  Iron: colors.textMuted,
  Bronze: '#D9A06B',
  Silver: '#CBD5E1',
  Gold: colors.primary,
  Platinum: '#7DD3FC',
  Diamond: '#A5B4FC',
  Elite: colors.accentSoft,
};

export function ProfileCard({ card, avatarUrl, onPress }: ProfileCardProps) {
  const { t, locale } = useI18n();
  const [focused, setFocused] = useState(false);
  const cosmetics = card.cosmetics as Record<string, string> | undefined;
  const hidden = locale === 'id' ? 'Privat' : 'Private';
  const accent = (item?: string) =>
    item?.endsWith('_epic')
      ? colors.accentSoft
      : item?.endsWith('_rare')
        ? '#7DD3FC'
        : colors.primary;

  const content = (
    <Card tone={cosmetics?.background ? 'sunken' : undefined} style={styles.card}>
      {cosmetics?.banner && (
        <View
          style={{ height: 8, backgroundColor: accent(cosmetics.banner), borderRadius: radii.sm }}
        />
      )}
      <View style={styles.head}>
        <Avatar
          name={card.display_name ?? card.username}
          uri={avatarUrl}
          size={56}
          ringColor={card.frame_key ? accent(card.frame_key) : undefined}
          accessibilityLabel={card.username}
        />
        <View style={styles.identity}>
          <AppText
            variant="h3"
            numberOfLines={1}
            style={cosmetics?.name_color ? { color: accent(cosmetics.name_color) } : undefined}
          >
            {card.display_name ?? `@${card.username}`}
          </AppText>
          <AppText variant="tiny" numberOfLines={1}>
            @{card.username}
          </AppText>
        </View>
        <Badge label={t('profile.card.level', { level: card.level })} tone="primary" />
      </View>

      {card.title ? (
        <AppText variant="eyebrow">{card.title}</AppText>
      ) : (
        <AppText variant="tiny" tone="dim">
          {t('profile.card.member')}
        </AppText>
      )}

      <View style={styles.tiers}>
        <TierCell label={t('profile.card.squat')} tier={card.squat_tier} hidden={hidden} />
        <TierCell label={t('profile.card.bench')} tier={card.bench_tier} hidden={hidden} />
        <TierCell label={t('profile.card.deadlift')} tier={card.deadlift_tier} hidden={hidden} />
      </View>
      {Object.entries(cosmetics ?? {})
        .sort()
        .filter(([slot]) => slot.startsWith('achievement_'))
        .map(([slot, item]) => (
          <AppText key={slot} variant="smallStrong">
            {achievementName(item, locale)}
          </AppText>
        ))}

      <View style={styles.foot}>
        <View style={styles.streak}>
          <Icon name="flame" size={16} color={colors.primary} strokeWidth={2} />
          <AppText variant="small">
            {card.streak === null ? hidden : t('profile.card.streak', { days: card.streak })}
          </AppText>
        </View>
        <AppText variant="tiny" tone="dim">
          {t('profile.card.member')}
        </AppText>
      </View>
      {['sticker_1', 'sticker_2', 'sticker_3'].map((slot) =>
        cosmetics?.[slot] ? (
          <Badge
            key={slot}
            label={
              cosmetics[slot].endsWith('_epic')
                ? 'III'
                : cosmetics[slot].endsWith('_rare')
                  ? 'II'
                  : 'I'
            }
            tone="primary"
          />
        ) : null,
      )}
    </Card>
  );

  if (!onPress) return content;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${card.username} profile`}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [pressed && styles.pressed, focused ? focusRing : null]}
    >
      {content}
    </Pressable>
  );
}

function TierCell({ label, tier, hidden }: { label: string; tier: string | null; hidden: string }) {
  const value = tier as RankTier | null;
  return (
    <View style={styles.tierCell}>
      <AppText variant="tiny" tone="dim" uppercase>
        {label}
      </AppText>
      <AppText
        variant="smallStrong"
        style={{ color: (value && tierColors[value]) || colors.textMuted }}
        numberOfLines={1}
      >
        {value ?? hidden}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  identity: {
    flex: 1,
    gap: 1,
  },
  tiers: {
    flexDirection: 'row',
    gap: 8,
  },
  tierCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pressed: {
    opacity: 0.9,
  },
});
