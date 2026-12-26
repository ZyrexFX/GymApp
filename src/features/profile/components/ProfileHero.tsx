import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import type { PublicProfileCard, RewardSummaryData } from '@/contracts';
import { rankLiftIcons, rankShieldIcon } from '@/features/rank/lib/rankIcons';
import type { RankLiftKey } from '@/features/rank/types';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Avatar } from '@/shared/ui/Avatar';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { focusRing } from '@/shared/ui/styles';
import { cosmeticAccent, itemLabel, tierAccent } from '../lib/profileItems';

export type ProfileHeroProps = {
  card: PublicProfileCard;
  avatarUrl: string | null;
  rewards: RewardSummaryData | null;
  busy: boolean;
  onChangePhoto: () => void;
};

export function ProfileHero({ card, avatarUrl, rewards, busy, onChangePhoto }: ProfileHeroProps) {
  const { t, locale } = useI18n();
  const [photoFocused, setPhotoFocused] = useState(false);
  const cosmetics = (card.cosmetics ?? {}) as Record<string, string>;
  const hidden = t('profile.hero.private');
  const level = card.level ?? rewards?.level ?? 1;
  const nameColor = cosmeticAccent(cosmetics.name_color);
  const bannerColor = cosmeticAccent(cosmetics.banner);
  const ringColor = cosmeticAccent(card.frame_key);
  const stickers = (['sticker_1', 'sticker_2', 'sticker_3'] as const).flatMap((slot, index) =>
    cosmetics[slot] ? [{ slot, index: index + 1, item: cosmetics[slot] }] : [],
  );

  const expLine =
    rewards && rewards.exp_for_next_level > 0
      ? t('profile.hero.levelExp', {
          level,
          into: formatNumber(rewards.exp_into_level, locale),
          target: formatNumber(rewards.exp_for_next_level, locale),
        })
      : t('profile.hero.level', { level });

  const streak = card.streak ?? rewards?.streak_days ?? null;

  return (
    <Card tone={cosmetics.background ? 'sunken' : 'accent'} padding="none" style={styles.card}>
      {bannerColor ? <View style={[styles.banner, { backgroundColor: bannerColor }]} /> : null}

      <View style={styles.body}>
        <View style={styles.head}>
          <View style={styles.avatarWrap}>
            <Avatar
              name={card.display_name ?? card.username}
              uri={avatarUrl}
              size={64}
              ringColor={ringColor}
              accessibilityLabel={card.username}
            />
            <Pressable
              nativeID="profile-photo"
              onPress={onChangePhoto}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={t('profile.hero.changePhoto')}
              accessibilityState={{ busy, disabled: busy }}
              onFocus={() => setPhotoFocused(true)}
              onBlur={() => setPhotoFocused(false)}
              style={({ pressed }) => [
                styles.photoButton,
                pressed && styles.photoPressed,
                photoFocused ? focusRing : null,
              ]}
            >
              {busy ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <View style={styles.photoInner}>
                  <Icon name="image-plus" size={15} color={colors.primary} strokeWidth={2} />
                </View>
              )}
            </Pressable>
          </View>

          <View style={styles.identity}>
            <View style={styles.nameRow}>
              <AppText
                variant="h3"
                numberOfLines={1}
                style={nameColor ? { color: nameColor } : undefined}
              >
                {card.display_name ?? `@${card.username}`}
              </AppText>
              {card.title ? <Badge label={card.title} tone="primary" /> : null}
            </View>
            {card.display_name ? (
              <AppText variant="tiny" numberOfLines={1}>
                @{card.username}
              </AppText>
            ) : null}
            <AppText variant="small" tone="muted">
              {expLine}
            </AppText>
          </View>

          <View style={styles.streak}>
            <Icon name="flame" size={18} color={colors.primary} strokeWidth={2} />
            <AppText variant="smallStrong">
              {streak === null ? hidden : t('profile.hero.streak', { days: streak })}
            </AppText>
          </View>
        </View>

        <View style={styles.tiers}>
          <TierCell
            lift="squat"
            label={t('profile.card.squat')}
            tier={card.squat_tier}
            hidden={hidden}
          />
          <TierCell
            lift="bench"
            label={t('profile.card.bench')}
            tier={card.bench_tier}
            hidden={hidden}
          />
          <TierCell
            lift="deadlift"
            label={t('profile.card.deadlift')}
            tier={card.deadlift_tier}
            hidden={hidden}
          />
        </View>

        {stickers.length > 0 ? (
          <View style={styles.stickers}>
            {stickers.map(({ slot, index, item }) => {
              const label = itemLabel('sticker', item, locale);
              return (
                <View
                  key={slot}
                  accessible
                  accessibilityLabel={`${t('profile.hero.sticker', { index })}: ${label}`}
                >
                  <Badge label={label} tone="primary" />
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

function TierCell({
  lift,
  label,
  tier,
  hidden,
}: {
  lift: RankLiftKey;
  label: string;
  tier: string | null;
  hidden: string;
}) {
  const accent = tierAccent(tier);
  return (
    <View style={styles.tierCell}>
      <Icon name={rankShieldIcon(tier)} size={28} />
      <View style={styles.tierLabelRow}>
        <Icon name={rankLiftIcons[lift]} size={12} />
        <AppText variant="tiny" tone="dim" uppercase>
          {label}
        </AppText>
      </View>
      <AppText variant="smallStrong" style={{ color: accent }} numberOfLines={1}>
        {tier ?? hidden}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderStyle: 'dashed',
    borderColor: 'rgba(216, 251, 103, 0.45)',
  },
  banner: {
    height: 10,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatarWrap: {
    width: 64,
    height: 64,
  },
  photoButton: {
    position: 'absolute',
    bottom: -10,
    right: -10,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  photoPressed: {
    opacity: 0.85,
  },
  photoInner: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.55)',
    backgroundColor: colors.limeSurface,
  },
  identity: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tiers: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  tierCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tierLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  stickers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
