import { useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { EmptyState } from '@/shared/ui/EmptyState';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen } from '@/shared/ui/Screen';
import { useFeed } from '../hooks/useFeed';
import type { FeedPost } from '../types';
import { PostCard } from './PostCard';
import { PostComposer } from './PostComposer';
import { ReportDialog } from './ReportDialog';

const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || 'support@gymapp.app';

export function FeedScreen({
  authorId = null,
  embedded = false,
  allowComposer = false,
  collapseAfter,
}: {
  authorId?: string | null;
  embedded?: boolean;
  allowComposer?: boolean;
  /** Batasi jumlah post yang tampil pertama; sisanya lewat tombol panah ke bawah. */
  collapseAfter?: number;
}) {
  const { t } = useI18n();
  const {
    posts,
    loading,
    loadingMore,
    hasMore,
    error,
    actionError,
    busyPostId,
    refresh,
    loadMore,
    react,
    remove,
    adjustCommentCount,
  } = useFeed(authorId);
  const [composerOpen, setComposerOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'post'; id: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<FeedPost | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const canCollapse = typeof collapseAfter === 'number' && posts.length > collapseAfter;
  const collapsed = canCollapse && !expanded;
  const visiblePosts =
    collapsed && typeof collapseAfter === 'number' ? posts.slice(0, collapseAfter) : posts;

  async function runDelete() {
    if (!confirmDelete) return;
    const ok = await remove(confirmDelete.id);
    if (!ok) return;
    setConfirmDelete(null);
    setFlash(t('social.feed.flash.deleted'));
  }

  const content = (
    <>
      {flash ? <InlineNotice tone="success" body={flash} /> : null}

      {allowComposer ? (
        <Card tone="accent" style={styles.composerCard}>
          <View style={styles.composerHead}>
            <Icon name="share" size={22} color={colors.primary} strokeWidth={2} />
            <View style={styles.composerText}>
              <AppText variant="smallStrong">{t('social.feed.composer.promptTitle')}</AppText>
              <AppText variant="tiny">{t('social.feed.composer.promptBody')}</AppText>
            </View>
          </View>
          <Button
            label={t('social.feed.createAction')}
            size="sm"
            icon={<Icon name="comment" size={17} color={colors.onPrimary} strokeWidth={2} />}
            onPress={() => {
              setFlash(null);
              setComposerOpen(true);
            }}
            testID="feed-composer-open"
          />
        </Card>
      ) : null}

      {error ? (
        <InlineNotice
          tone="danger"
          body={t('social.feed.loadError')}
          actionLabel={t('common.retry')}
          onAction={() => void refresh()}
        />
      ) : null}

      {actionError && !confirmDelete ? (
        <InlineNotice tone="danger" body={t('social.feed.actionError')} />
      ) : null}

      {loading && posts.length === 0 ? (
        <Card>
          <AppText variant="small" tone="muted">
            {t('common.loading')}
          </AppText>
        </Card>
      ) : posts.length === 0 && !error ? (
        <EmptyState
          icon={<Icon name="share" size={30} color={colors.primary} strokeWidth={2} />}
          title={t(authorId ? 'social.feed.profile.emptyTitle' : 'social.feed.empty.title')}
          body={t(authorId ? 'social.feed.profile.emptyBody' : 'social.feed.empty.body')}
          actionLabel={allowComposer ? t('social.feed.createAction') : undefined}
          onAction={allowComposer ? () => setComposerOpen(true) : undefined}
        />
      ) : (
        <View style={styles.list}>
          {visiblePosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              busy={busyPostId === post.id}
              onReact={() => void react(post.id)}
              onDelete={() => {
                setFlash(null);
                setConfirmDelete(post);
              }}
              onReport={() => {
                setFlash(null);
                setReportTarget({ type: 'post', id: post.id });
              }}
              onCommentCountChange={(delta) => adjustCommentCount(post.id, delta)}
            />
          ))}

          {hasMore && (!canCollapse || expanded) ? (
            <Button
              label={loadingMore ? t('social.feed.loadingMore') : t('social.feed.loadMore')}
              variant="secondary"
              loading={loadingMore}
              disabled={loadingMore}
              onPress={() => void loadMore()}
              testID="feed-load-more"
            />
          ) : null}

          {canCollapse ? (
            <Pressable
              onPress={() => setExpanded((current) => !current)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={
                expanded
                  ? t('social.feed.profile.showLess')
                  : t('social.feed.profile.showAll', { count: posts.length })
              }
              testID="feed-collapse-toggle"
              style={({ pressed }) => [styles.collapseToggle, pressed && styles.collapsePressed]}
            >
              <AppText variant="smallStrong" tone="primary">
                {expanded
                  ? t('social.feed.profile.showLess')
                  : t('social.feed.profile.showAll', { count: posts.length })}
              </AppText>
              <View style={[styles.collapseChevron, expanded && styles.collapseChevronOpen]}>
                <Icon name="chevron-down" size={16} color={colors.primary} strokeWidth={2.4} />
              </View>
            </Pressable>
          ) : null}
        </View>
      )}

      {allowComposer ? (
        <Card tone="sunken" style={styles.supportCard}>
          <View style={styles.supportHead}>
            <Icon name="life-buoy" size={19} color={colors.accentSoft} strokeWidth={2} />
            <AppText variant="smallStrong">{t('social.feed.support.title')}</AppText>
          </View>
          <AppText variant="tiny">{t('social.feed.support.body')}</AppText>
          <Button
            label={t('social.feed.support.action', { email: SUPPORT_EMAIL })}
            variant="secondary"
            size="sm"
            onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
            testID="feed-support-contact"
          />
        </Card>
      ) : null}
    </>
  );

  const dialogs = (
    <>
      <PostComposer
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        onCreated={() => {
          setComposerOpen(false);
          setFlash(t('social.feed.flash.posted'));
          void refresh(true);
        }}
      />

      <ReportDialog
        visible={Boolean(reportTarget)}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onReported={() => {
          setReportTarget(null);
          setFlash(t('social.feed.flash.reported'));
        }}
      />

      <Dialog
        visible={Boolean(confirmDelete)}
        title={t('social.feed.confirm.deleteTitle')}
        subtitle={t('social.feed.confirm.deleteBody')}
        onClose={() => setConfirmDelete(null)}
        dismissible={!busyPostId}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setConfirmDelete(null)}
              disabled={Boolean(busyPostId)}
            />
            <Button
              label={
                busyPostId ? t('social.feed.actions.working') : t('social.feed.actions.delete')
              }
              variant="danger"
              loading={Boolean(busyPostId)}
              disabled={Boolean(busyPostId)}
              onPress={() => void runDelete()}
              testID="feed-delete-confirm"
            />
          </>
        }
      >
        {actionError ? <InlineNotice tone="danger" body={t('social.feed.actionError')} /> : null}
      </Dialog>
    </>
  );

  if (embedded) {
    return (
      <>
        {content}
        {dialogs}
      </>
    );
  }

  return (
    <>
      <Screen>
        <PageHeader
          eyebrow={t('social.feed.eyebrow')}
          title={t('social.feed.title')}
          subtitle={t('social.feed.description')}
        />
        {content}
      </Screen>
      {dialogs}
    </>
  );
}

const styles = StyleSheet.create({
  composerCard: {
    gap: spacing.sm,
  },
  composerHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  composerText: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  list: {
    gap: spacing.md,
  },
  collapseToggle: {
    alignSelf: 'center',
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.3)',
    backgroundColor: colors.limeSurface,
  },
  collapsePressed: {
    backgroundColor: colors.surfaceRaised,
  },
  collapseChevron: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapseChevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
  supportCard: {
    gap: spacing.sm,
  },
  supportHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
