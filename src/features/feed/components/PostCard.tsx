import { Image } from 'expo-image';
import { Icon } from '@/shared/ui/Icon';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAvatarUrl } from '@/features/friends/hooks/useAvatarUrl';
import { formatDate, formatNumber, formatWeight } from '@/shared/i18n/format';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Avatar } from '@/shared/ui/Avatar';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { usePostPhotoUrl } from '../hooks/usePostPhotoUrl';
import { exerciseName } from '../lib/feed';
import type { FeedPost } from '../types';
import { CommentSection } from './CommentSection';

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

function frameColor(key: string | null): string | undefined {
  if (!key) return undefined;
  if (key.endsWith('_epic')) return colors.accentSoft;
  if (key.endsWith('_rare')) return '#7DD3FC';
  return colors.primary;
}

export function PostCard({
  post,
  busy,
  onReact,
  onDelete,
  onReport,
  onCommentCountChange,
}: {
  post: FeedPost;
  busy: boolean;
  onReact: () => void;
  onDelete: () => void;
  onReport: () => void;
  onCommentCountChange: (delta: number) => void;
}) {
  const { t, locale } = useI18n();
  const avatarUrl = useAvatarUrl(post.author.avatarPath);
  const photoUrl = usePostPhotoUrl(post.photoPath);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const name = post.author.displayName ?? `@${post.author.username}`;
  const summary = post.summary;
  const shownExercises = summary?.exercises.slice(0, 5) ?? [];
  const hiddenExercises = (summary?.exercises.length ?? 0) - shownExercises.length;

  return (
    <Card padding="md" style={styles.card} testID={`feed-post-${post.id}`}>
      <View style={styles.head}>
        <Avatar
          name={name}
          uri={avatarUrl}
          size={48}
          ringColor={frameColor(post.author.frameKey)}
          accessibilityLabel={post.author.username}
        />
        <View style={styles.identity}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="tiny" numberOfLines={1}>
            @{post.author.username} ·{' '}
            {formatDate(post.createdAt, locale, {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </AppText>
        </View>
        <View style={styles.headBadges}>
          {post.author.level !== null ? (
            <Badge label={t('social.friends.level', { level: post.author.level })} tone="primary" />
          ) : null}
          {post.mine ? (
            <Badge
              label={t(
                post.visibility === 'private'
                  ? 'social.feed.visibility.private'
                  : 'social.feed.visibility.friends',
              )}
              tone={post.visibility === 'private' ? 'warning' : 'neutral'}
              icon={
                post.visibility === 'private' ? (
                  <Icon name="lock" size={11} color={colors.warning} strokeWidth={2} />
                ) : (
                  <Icon name="users" size={11} color={colors.textMuted} strokeWidth={2} />
                )
              }
            />
          ) : null}
        </View>
      </View>

      {post.author.title ? (
        <AppText variant="eyebrow">{post.author.title}</AppText>
      ) : null}

      {post.author.squatTier ||
      post.author.benchTier ||
      post.author.deadliftTier ? (
        <View style={styles.tiers}>
          {(
            [
              ['squat', post.author.squatTier, 'profile.card.squat'],
              ['bench', post.author.benchTier, 'profile.card.bench'],
              ['deadlift', post.author.deadliftTier, 'profile.card.deadlift'],
            ] as const
          ).map(([key, tier, labelKey]) =>
            tier ? (
              <AppText key={key} variant="tiny">
                {t(labelKey)}:{' '}
                <AppText
                  variant="tiny"
                  style={{ color: tierColors[tier] ?? colors.textMuted }}
                >
                  {tier}
                </AppText>
              </AppText>
            ) : null,
          )}
        </View>
      ) : null}

      {post.caption ? (
        <AppText variant="body" style={styles.caption}>
          {post.caption}
        </AppText>
      ) : null}

      {summary ? (
        <View style={styles.summary} testID={`feed-summary-${post.id}`}>
          <AppText variant="smallStrong">
            {summary.sessionName ?? t('social.feed.summary.title')}
          </AppText>
          <View style={styles.summaryStats}>
            <SummaryStat
              value={t('social.feed.summary.sets', { count: summary.setCount })}
            />
            <SummaryStat
              value={t('social.feed.summary.exercises', { count: summary.exerciseCount })}
            />
            <SummaryStat value={formatWeight(summary.totalVolumeKg, locale)} />
          </View>

          {shownExercises.map((exercise) => (
            <View key={exercise.slug} style={styles.exerciseRow}>
              <AppText variant="small" style={styles.exerciseName} numberOfLines={1}>
                {exerciseName(exercise, locale)}
              </AppText>
              <AppText variant="tiny" tone="dim">
                {t('social.feed.summary.exerciseLine', {
                  sets: exercise.sets,
                  weight:
                    exercise.bestWeightKg === null
                      ? '—'
                      : formatNumber(exercise.bestWeightKg, locale, {
                          maximumFractionDigits: 1,
                        }),
                  reps: exercise.bestReps ?? '—',
                })}
              </AppText>
            </View>
          ))}
          {hiddenExercises > 0 ? (
            <AppText variant="tiny" tone="dim">
              {t('social.feed.summary.more', { count: hiddenExercises })}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {post.photoPath ? (
        <View style={styles.photoFrame}>
          {photoUrl ? (
            <Image
              source={{ uri: photoUrl }}
              style={styles.photo}
              contentFit="cover"
              transition={150}
              accessibilityLabel={t('social.feed.post.photoAlt')}
            />
          ) : (
            <View style={[styles.photo, styles.photoPlaceholder]} />
          )}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={onReact}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={t(
            post.reacted ? 'social.feed.actions.unreact' : 'social.feed.actions.react',
          )}
          accessibilityState={{ selected: post.reacted, disabled: busy }}
          testID={`feed-react-${post.id}`}
          style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
        >
          <Icon name="like"
            size={19}
            color={post.reacted ? colors.primary : colors.textMuted}
            fill={post.reacted ? colors.primary : 'transparent'}
            strokeWidth={2}
          />
          <AppText variant="smallStrong" tone={post.reacted ? 'primary' : 'muted'}>
            {post.reactionCount}
          </AppText>
        </Pressable>

        <Pressable
          onPress={() => setCommentsOpen((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={t('social.feed.actions.comments')}
          accessibilityState={{ expanded: commentsOpen }}
          testID={`feed-comments-${post.id}`}
          style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
        >
          <Icon name="comment" size={19} color={colors.textMuted} strokeWidth={2} />
          <AppText variant="smallStrong" tone="muted">
            {post.commentCount}
          </AppText>
        </Pressable>

        <View style={styles.actionSpacer} />

        <Button
          label={t('social.feed.actions.report')}
          variant="ghost"
          size="sm"
          icon={<Icon name="flag" size={16} color={colors.textMuted} strokeWidth={2} />}
          onPress={onReport}
          testID={`feed-report-${post.id}`}
        />
        {post.mine ? (
          <Button
            label={t('social.feed.actions.delete')}
            variant="ghost"
            size="sm"
            icon={<Icon name="trash" size={16} color={colors.dangerSoft} strokeWidth={2} />}
            onPress={onDelete}
            disabled={busy}
            testID={`feed-delete-${post.id}`}
          />
        ) : null}
      </View>

      {commentsOpen ? (
        <CommentSection
          postId={post.id}
          postMine={post.mine}
          onCountChange={onCommentCountChange}
        />
      ) : null}

      {busy ? <AppText variant="tiny">{t('social.feed.actions.working')}</AppText> : null}
    </Card>
  );
}

function SummaryStat({ value }: { value: string }) {
  return (
    <View style={styles.stat}>
      <AppText variant="tiny" tone="dim">
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  identity: {
    flex: 1,
    minWidth: 120,
    gap: 1,
  },
  headBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  tiers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  caption: {
    marginTop: 2,
  },
  summary: {
    gap: 6,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  summaryStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  stat: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  exerciseName: {
    flex: 1,
    minWidth: 0,
  },
  photoFrame: {
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  photoPlaceholder: {
    opacity: 0.4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
    paddingTop: 2,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
  },
  actionPressed: {
    backgroundColor: colors.surfaceSunken,
  },
  actionSpacer: {
    flex: 1,
    minWidth: 4,
  },
});
