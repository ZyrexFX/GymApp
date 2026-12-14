import { useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { StyleSheet, View } from 'react-native';

import type { FriendActionsProps } from '@/contracts';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { useFriendActions } from '../hooks/useFriendActions';
import { friendStateKey } from '../lib/friends';
import type { FriendAction } from '../types';

/**
 * Implementasi nyata kontrak FriendActions. Stub di features/profile
 * hanya me-re-export komponen ini supaya halaman /u/[id] milik Dev B tetap utuh.
 */
export function FriendActions({
  userId,
  isFriend,
  isBlocked,
  onAdd,
  onRemove,
  onBlock,
}: FriendActionsProps) {
  const { t } = useI18n();
  const { state, loading, busy, error, perform } = useFriendActions(userId, {
    isFriend,
    isBlocked,
  });
  const [confirmAction, setConfirmAction] = useState<'remove' | 'block' | null>(null);

  async function run(action: FriendAction) {
    const ok = await perform(action);
    if (!ok) return;
    if (action === 'send') onAdd?.();
    if (action === 'remove') onRemove?.();
    if (action === 'block') onBlock?.();
  }

  async function confirm() {
    if (!confirmAction) return;
    const action = confirmAction;
    const ok = await perform(action);
    if (ok) {
      setConfirmAction(null);
      if (action === 'remove') onRemove?.();
      if (action === 'block') onBlock?.();
    }
  }

  const confirmTitle =
    confirmAction === 'remove'
      ? t('social.friends.confirm.removeTitle')
      : t('social.friends.confirm.blockTitle');
  const confirmBody =
    confirmAction === 'remove'
      ? t('social.friends.confirm.removeBody')
      : t('social.friends.confirm.blockBody');
  const confirmLabel =
    confirmAction === 'remove'
      ? t('social.friends.actions.remove')
      : t('social.friends.actions.block');

  return (
    <>
      <Card padding="md" style={styles.card}>
        <View style={styles.text}>
          <AppText variant="smallStrong">{t('social.friends.actionsTitle')}</AppText>
          {loading ? (
            <AppText variant="tiny">{t('common.loading')}</AppText>
          ) : (
            <AppText variant="tiny">{t(friendStateKey(state))}</AppText>
          )}
        </View>

        {error ? <InlineNotice tone="danger" body={t('social.friends.actionError')} /> : null}

        <View style={styles.buttons}>
          {state === 'none' ? (
            <Button
              label={t('social.friends.actions.send')}
              variant="primary"
              size="sm"
              icon={<Icon name="user-plus" size={17} color={colors.onPrimary} strokeWidth={2} />}
              loading={busy}
              disabled={loading}
              onPress={() => void run('send')}
              testID={`friend-action-send-${userId}`}
            />
          ) : null}

          {state === 'pending_out' ? (
            <Button
              label={t('social.friends.actions.cancel')}
              variant="secondary"
              size="sm"
              icon={<Icon name="close" size={17} color={colors.text} strokeWidth={2} />}
              loading={busy}
              disabled={loading}
              onPress={() => void run('cancel')}
              testID={`friend-action-cancel-${userId}`}
            />
          ) : null}

          {state === 'pending_in' ? (
            <>
              <Button
                label={t('social.friends.actions.accept')}
                variant="primary"
                size="sm"
                icon={<Icon name="check" size={17} color={colors.onPrimary} strokeWidth={2} />}
                loading={busy}
                disabled={loading}
                onPress={() => void run('accept')}
                testID={`friend-action-accept-${userId}`}
              />
              <Button
                label={t('social.friends.actions.decline')}
                variant="ghost"
                size="sm"
                disabled={loading || busy}
                onPress={() => void run('decline')}
                testID={`friend-action-decline-${userId}`}
              />
            </>
          ) : null}

          {state === 'friend' ? (
            <Button
              label={t('social.friends.actions.remove')}
              variant="secondary"
              size="sm"
              icon={<Icon name="user-minus" size={17} color={colors.text} strokeWidth={2} />}
              disabled={loading || busy}
              onPress={() => setConfirmAction('remove')}
              testID={`friend-action-remove-${userId}`}
            />
          ) : null}

          {state === 'blocked' ? (
            <Button
              label={t('social.friends.actions.unblock')}
              variant="secondary"
              size="sm"
              loading={busy}
              disabled={loading}
              onPress={() => void run('unblock')}
              testID={`friend-action-unblock-${userId}`}
            />
          ) : null}

          {state !== 'blocked' && state !== 'self' ? (
            <Button
              label={t('social.friends.actions.block')}
              variant="ghost"
              size="sm"
              icon={<Icon name="ban" size={16} color={colors.textMuted} strokeWidth={2} />}
              disabled={loading || busy}
              onPress={() => setConfirmAction('block')}
              testID={`friend-action-block-${userId}`}
            />
          ) : null}
        </View>
      </Card>

      <Dialog
        visible={Boolean(confirmAction)}
        title={confirmTitle}
        subtitle={confirmBody}
        onClose={() => setConfirmAction(null)}
        dismissible={!busy}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setConfirmAction(null)}
              disabled={busy}
            />
            <Button
              label={busy ? t('social.friends.actions.working') : confirmLabel}
              variant={confirmAction === 'remove' ? 'secondary' : 'danger'}
              onPress={() => void confirm()}
              loading={busy}
              disabled={busy}
            />
          </>
        }
      >
        {error ? <InlineNotice tone="danger" body={t('social.friends.actionError')} /> : null}
      </Dialog>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  text: {
    gap: 2,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
