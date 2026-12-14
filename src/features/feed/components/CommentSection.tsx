import { useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAvatarUrl } from '@/features/friends/hooks/useAvatarUrl';
import { formatDate } from '@/shared/i18n/format';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Avatar } from '@/shared/ui/Avatar';
import { Button } from '@/shared/ui/Button';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';
import { usePostComments } from '../hooks/usePostComments';
import { canDeleteComment, MAX_COMMENT_LENGTH } from '../lib/feed';
import { isContentBlocked } from '../lib/feedApi';
import type { FeedComment } from '../types';

export function CommentSection({
  postId,
  postMine,
  onCountChange,
}: {
  postId: string;
  postMine: boolean;
  onCountChange: (delta: number) => void;
}) {
  const { t } = useI18n();
  const { comments, loading, error, actionError, busy, load, add, remove } = usePostComments(
    postId,
    true,
    onCountChange,
  );
  const [body, setBody] = useState('');

  async function submit() {
    const trimmed = body.trim();
    if (!trimmed) return;
    const ok = await add(trimmed);
    if (ok) setBody('');
  }

  return (
    <View style={styles.section} testID={`feed-comment-section-${postId}`}>
      <AppText variant="smallStrong">{t('social.feed.comments.title')}</AppText>

      {loading ? (
        <AppText variant="tiny">{t('common.loading')}</AppText>
      ) : error ? (
        <InlineNotice
          tone="danger"
          body={t('social.feed.comments.loadError')}
          actionLabel={t('common.retry')}
          onAction={() => void load()}
        />
      ) : comments.length === 0 ? (
        <AppText variant="tiny" tone="dim">
          {t('social.feed.comments.empty')}
        </AppText>
      ) : (
        <View style={styles.list}>
          {comments.map((comment) => (
            <CommentRow
              key={comment.id}
              comment={comment}
              canDelete={canDeleteComment(comment, { mine: postMine })}
              disabled={busy}
              onDelete={() => void remove(comment.id)}
            />
          ))}
        </View>
      )}

      {actionError ? (
        <InlineNotice
          tone="danger"
          body={
            isContentBlocked(new Error(actionError))
              ? t('social.feed.contentBlocked')
              : t('social.feed.comments.error')
          }
        />
      ) : null}

      <TextField
        label={t('social.feed.comments.placeholder')}
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={MAX_COMMENT_LENGTH}
        testID={`feed-comment-input-${postId}`}
      />
      <View style={styles.sendRow}>
        <AppText variant="tiny" tone="dim">
          {body.trim().length}/{MAX_COMMENT_LENGTH}
        </AppText>
        <Button
          label={t('social.feed.comments.send')}
          size="sm"
          icon={<Icon name="send" size={16} color={colors.onPrimary} strokeWidth={2} />}
          loading={busy}
          disabled={busy || body.trim().length === 0}
          onPress={() => void submit()}
          testID={`feed-comment-send-${postId}`}
        />
      </View>
    </View>
  );
}

function CommentRow({
  comment,
  canDelete,
  disabled,
  onDelete,
}: {
  comment: FeedComment;
  canDelete: boolean;
  disabled: boolean;
  onDelete: () => void;
}) {
  const { t, locale } = useI18n();
  const avatarUrl = useAvatarUrl(comment.author.avatarPath);
  const name = comment.author.displayName ?? `@${comment.author.username}`;

  return (
    <View style={styles.comment}>
      <Avatar name={name} uri={avatarUrl} size={32} accessibilityLabel={comment.author.username} />
      <View style={styles.commentBody}>
        <View style={styles.commentHead}>
          <AppText variant="smallStrong" numberOfLines={1} style={styles.commentName}>
            {name}
          </AppText>
          <AppText variant="tiny" tone="dim">
            {formatDate(comment.createdAt, locale, {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </AppText>
        </View>
        <AppText variant="small" style={styles.commentText}>
          {comment.body}
        </AppText>
      </View>
      {canDelete ? (
        <Pressable
          onPress={onDelete}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={t('social.feed.comments.delete')}
          testID={`feed-comment-delete-${comment.id}`}
          style={({ pressed }) => [styles.delete, pressed && styles.deletePressed]}
        >
          <Icon name="trash" size={15} color={colors.dangerSoft} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  list: {
    gap: spacing.sm,
  },
  comment: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  commentBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  commentHead: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  commentName: {
    flexShrink: 1,
  },
  commentText: {
    color: colors.textMuted,
  },
  delete: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  deletePressed: {
    backgroundColor: colors.surfaceSunken,
  },
  sendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
