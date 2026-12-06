import { Pressable, StyleSheet, View } from 'react-native';
import { Flame } from 'lucide-react-native';
import { useState } from 'react';

import type { ProfileCardProps, RankTier } from '@/contracts';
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
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);

  const content = (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Avatar
          name={card.display_name ?? card.username}
          uri={avatarUrl}
          size={56}
          ringColor={colors.primary}
          accessibilityLabel={card.username}
        />
        <View style={styles.identity}>
          <AppText variant="h3" numberOfLines={1}>
            {card.display_name ?? `@${card.username}`}
          </AppText>
          <AppText variant="tiny" numberOfLines={1}>
            @{card.username}
          </AppText>
        </View>
        <Badge
          label={t('profile.card.level', { level: card.level })}
          tone="primary"
        />
      </View>

      {card.title ? (
        <AppText variant="eyebrow">{card.title}</AppText>
      ) : (
        <AppText variant="tiny" tone="dim">
          {t('profile.card.member')}
        </AppText>
      )}

      <View style={styles.tiers}>
        <TierCell label={t('profile.card.squat')} tier={card.squat_tier} />
        <TierCell label={t('profile.card.bench')} tier={card.bench_tier} />
        <TierCell label={t('profile.card.deadlift')} tier={card.deadlift_tier} />
      </View>

      <View style={styles.foot}>
        <View style={styles.streak}>
          <Flame size={16} color={colors.primary} strokeWidth={2} />
          <AppText variant="small">
            {card.streak === null
              ? '—'
              : t('profile.card.streak', { days: card.streak })}
          </AppText>
        </View>
        <AppText variant="tiny" tone="dim">
          {t('profile.card.member')}
        </AppText>
      </View>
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

function TierCell({ label, tier }: { label: string; tier: string | null }) {
  const value: RankTier = (tier as RankTier | null) ?? 'Unranked';
  return (
    <View style={styles.tierCell}>
      <AppText variant="tiny" tone="dim" uppercase>
        {label}
      </AppText>
      <AppText
        variant="smallStrong"
        style={{ color: tierColors[value] ?? colors.textMuted }}
        numberOfLines={1}
      >
        {value}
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
