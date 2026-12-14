import { useRouter } from 'expo-router';
import { Icon } from '@/shared/ui/Icon';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDate } from '@/shared/i18n/format';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { EmptyState } from '@/shared/ui/EmptyState';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen } from '@/shared/ui/Screen';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { TextField } from '@/shared/ui/TextField';
import { PersonRow } from './PersonRow';
import { useFriends, type FriendListAction } from '../hooks/useFriends';
import { useProfileSearch } from '../hooks/useProfileSearch';
import { stateAfterAction, stateAfterResult } from '../lib/friends';
import { sendFriendRequest } from '../lib/friendsApi';
import type { FriendPerson, FriendRequest, ProfileSearchResult } from '../types';

type SearchAction = 'send' | 'cancel' | 'accept' | 'decline';

const flashKeys: Record<FriendListAction | SearchAction, string> = {
  send: 'social.friends.flash.requestSent',
  accept: 'social.friends.flash.accepted',
  decline: 'social.friends.flash.declined',
  cancel: 'social.friends.flash.cancelled',
  remove: 'social.friends.flash.removed',
  block: 'social.friends.flash.blocked',
  unblock: 'social.friends.flash.unblocked',
};

export function FriendsScreen({ embedded = false }: { embedded?: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const {
    friends,
    requests,
    blocked,
    incomingCount,
    loading,
    error,
    actionError,
    busyUserId,
    refresh,
    run,
  } = useFriends();
  const search = useProfileSearch();

  const [searchBusyId, setSearchBusyId] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{
    action: 'remove' | 'block';
    person: FriendPerson;
  } | null>(null);

  const incoming = requests.filter((request) => request.direction === 'in');
  const outgoing = requests.filter((request) => request.direction === 'out');
  const friendCount = t(friends.length === 1 ? 'social.friends.countOne' : 'social.friends.count', {
    count: friends.length,
  });

  async function actOnSearch(person: ProfileSearchResult, action: SearchAction) {
    setSearchBusyId(person.userId);
    setSearchError(null);
    setFlash(null);

    if (action === 'send') {
      const result = await sendFriendRequest(person.userId);
      if (result.error || !result.result || result.result === 'blocked') {
        setSearchError(t('social.friends.actionError'));
        setSearchBusyId(null);
        return;
      }
      search.updateState(person.userId, stateAfterResult(person.state, result.result));
      await refresh(true);
    } else {
      const ok = await run(person.userId, action);
      if (!ok) {
        setSearchBusyId(null);
        return;
      }
      search.updateState(person.userId, stateAfterAction(person.state, action));
    }

    setFlash(t(flashKeys[action]));
    setSearchBusyId(null);
  }

  /** Jaga baris hasil pencarian tetap sinkron setelah aksi dari daftar. */
  function syncSearchState(targetUserId: string, action: FriendListAction) {
    search.updateState(targetUserId, stateAfterAction('none', action));
    // Blokir/buka blokir mengubah visibilitas di server, jadi muat ulang hasil.
    if (search.ready) void search.refresh();
  }

  async function actOnRequest(request: FriendRequest, action: FriendListAction) {
    setFlash(null);
    const ok = await run(request.userId, action);
    if (!ok) return;
    syncSearchState(request.userId, action);
    setFlash(t(flashKeys[action]));
  }

  async function actOnFriend(person: FriendPerson, action: FriendListAction) {
    setFlash(null);
    if (action === 'remove' || action === 'block') {
      setConfirm({ action, person });
      return;
    }
    const ok = await run(person.userId, action);
    if (!ok) return;
    syncSearchState(person.userId, action);
    setFlash(t(flashKeys[action]));
  }

  async function runConfirm() {
    if (!confirm) return;
    const { action, person } = confirm;
    const ok = await run(person.userId, action);
    if (!ok) return;
    setConfirm(null);
    syncSearchState(person.userId, action);
    setFlash(t(flashKeys[action]));
  }

  function renderSearchActions(person: ProfileSearchResult) {
    const busy = searchBusyId === person.userId;

    switch (person.state) {
      case 'none':
        return (
          <Button
            label={t('social.friends.actions.send')}
            variant="secondary"
            size="sm"
            icon={<Icon name="user-plus" size={17} color={colors.text} strokeWidth={2} />}
            loading={busy}
            disabled={busy}
            onPress={() => void actOnSearch(person, 'send')}
            testID={`friend-search-send-${person.userId}`}
          />
        );
      case 'pending_out':
        return (
          <>
            <Badge label={t('social.friends.state.pending_out')} tone="warning" />
            <Button
              label={t('social.friends.actions.cancel')}
              variant="ghost"
              size="sm"
              loading={busy}
              disabled={busy}
              onPress={() => void actOnSearch(person, 'cancel')}
              testID={`friend-search-cancel-${person.userId}`}
            />
          </>
        );
      case 'pending_in':
        return (
          <>
            <Button
              label={t('social.friends.actions.accept')}
              variant="primary"
              size="sm"
              loading={busy}
              disabled={busy}
              onPress={() => void actOnSearch(person, 'accept')}
              testID={`friend-search-accept-${person.userId}`}
            />
            <Button
              label={t('social.friends.actions.decline')}
              variant="ghost"
              size="sm"
              disabled={busy}
              onPress={() => void actOnSearch(person, 'decline')}
              testID={`friend-search-decline-${person.userId}`}
            />
          </>
        );
      case 'friend':
        return <Badge label={t('social.friends.state.friend')} tone="accent" />;
      case 'blocked':
        return <Badge label={t('social.friends.state.blocked')} tone="danger" />;
      case 'self':
        return null;
    }
  }

  const header = (
    <PageHeader
      eyebrow={t('social.eyebrow')}
      title={t('social.title')}
      subtitle={t('social.description')}
      action={<Badge label={friendCount} tone="neutral" />}
    />
  );

  const content = (
    <>
      {flash ? <InlineNotice tone="success" body={flash} /> : null}

        <Card padding="md" style={styles.searchCard}>
          <SectionHeader title={t('social.friends.search.title')} />
          <TextField
            label={t('social.friends.search.label')}
            placeholder={t('social.friends.search.placeholder')}
            value={search.query}
            onChangeText={search.setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            icon={<Icon name="search" size={18} color={colors.textDim} strokeWidth={2} />}
          />

          {searchError ? <InlineNotice tone="danger" body={searchError} /> : null}

          {!search.ready ? (
            <AppText variant="tiny">{t('social.friends.search.hint')}</AppText>
          ) : search.loading ? (
            <AppText variant="small" tone="muted">
              {t('social.friends.search.searching')}
            </AppText>
          ) : search.error ? (
            <InlineNotice
              tone="danger"
              body={t('social.friends.search.error')}
              actionLabel={t('common.retry')}
              onAction={() => void search.refresh()}
            />
          ) : search.results.length === 0 ? (
            <InlineNotice tone="info" body={t('social.friends.search.none')} />
          ) : (
            <View style={styles.list}>
              {search.results.map((person) => (
                <PersonRow
                  key={person.userId}
                  person={person}
                  badges={
                    person.state === 'friend' || person.state === 'blocked'
                      ? renderSearchActions(person)
                      : undefined
                  }
                  actions={
                    person.state === 'friend' || person.state === 'blocked'
                      ? undefined
                      : renderSearchActions(person)
                  }
                />
              ))}
            </View>
          )}
        </Card>

        {error ? (
          <InlineNotice
            tone="danger"
            body={t('social.friends.loadError')}
            actionLabel={t('common.retry')}
            onAction={() => void refresh()}
          />
        ) : null}

        {actionError && !confirm ? (
          <InlineNotice tone="danger" body={t('social.friends.actionError')} />
        ) : null}

        {incoming.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              title={t('social.friends.sections.incoming')}
              action={<Badge label={String(incomingCount)} tone="warning" />}
            />
            <AppText variant="tiny">
              {t('social.friends.sectionsHint.incoming', { count: incomingCount })}
            </AppText>
            <View style={styles.list}>
              {incoming.map((request) => (
                <PersonRow
                  key={request.friendshipId}
                  person={request}
                  subtitle={t('social.friends.labels.incoming')}
                  actions={
                    <>
                      <Button
                        label={t('social.friends.actions.accept')}
                        variant="primary"
                        size="sm"
                        loading={busyUserId === request.userId}
                        disabled={busyUserId === request.userId}
                        onPress={() => void actOnRequest(request, 'accept')}
                        testID={`friend-request-accept-${request.userId}`}
                      />
                      <Button
                        label={t('social.friends.actions.decline')}
                        variant="ghost"
                        size="sm"
                        disabled={busyUserId === request.userId}
                        onPress={() => void actOnRequest(request, 'decline')}
                        testID={`friend-request-decline-${request.userId}`}
                      />
                    </>
                  }
                />
              ))}
            </View>
          </View>
        ) : null}

        {outgoing.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              title={t('social.friends.sections.outgoing')}
              action={<Badge label={String(outgoing.length)} tone="neutral" />}
            />
            <AppText variant="tiny">
              {t('social.friends.sectionsHint.outgoing', { count: outgoing.length })}
            </AppText>
            <View style={styles.list}>
              {outgoing.map((request) => (
                <PersonRow
                  key={request.friendshipId}
                  person={request}
                  subtitle={t('social.friends.labels.outgoing')}
                  actions={
                    <Button
                      label={t('social.friends.actions.cancel')}
                      variant="ghost"
                      size="sm"
                      loading={busyUserId === request.userId}
                      disabled={busyUserId === request.userId}
                      onPress={() => void actOnRequest(request, 'cancel')}
                      testID={`friend-request-cancel-${request.userId}`}
                    />
                  }
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHeader
            title={t('social.friends.sections.friends')}
            action={<Badge label={friendCount} tone="neutral" />}
          />
          {loading && friends.length === 0 ? (
            <AppText variant="small" tone="muted">
              {t('common.loading')}
            </AppText>
          ) : friends.length === 0 ? (
            <EmptyState
              icon={<Icon name="users" size={30} color={colors.primary} strokeWidth={2} />}
              title={t('social.friends.empty.title')}
              body={t('social.friends.empty.body')}
            />
          ) : (
            <View style={styles.list}>
              {friends.map((friend) => (
                <PersonRow
                  key={friend.userId}
                  person={friend}
                  subtitle={
                    friend.friendsSince
                      ? t('social.friends.labels.since', {
                          date: formatDate(friend.friendsSince, locale),
                        })
                      : undefined
                  }
                  actions={
                    <>
                      <Button
                        label={t('social.friends.actions.viewProfile')}
                        variant="secondary"
                        size="sm"
                        onPress={() => router.navigate(`/u/${friend.userId}`)}
                        testID={`friend-view-${friend.userId}`}
                      />
                      <Button
                        label={t('social.friends.actions.remove')}
                        variant="ghost"
                        size="sm"
                        disabled={busyUserId === friend.userId}
                        onPress={() => void actOnFriend(friend, 'remove')}
                        testID={`friend-remove-${friend.userId}`}
                      />
                    </>
                  }
                />
              ))}
            </View>
          )}
        </View>

        {blocked.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              title={t('social.friends.sections.blocked')}
              action={<Badge label={String(blocked.length)} tone="danger" />}
            />
            <AppText variant="tiny">{t('social.friends.sectionsHint.blocked')}</AppText>
            <View style={styles.list}>
              {blocked.map((user) => (
                <PersonRow
                  key={user.userId}
                  person={user}
                  subtitle={
                    user.blockedAt
                      ? t('social.friends.labels.blockedAt', {
                          date: formatDate(user.blockedAt, locale),
                        })
                      : undefined
                  }
                  actions={
                    <Button
                      label={t('social.friends.actions.unblock')}
                      variant="secondary"
                      size="sm"
                      loading={busyUserId === user.userId}
                      disabled={busyUserId === user.userId}
                      onPress={() => void actOnFriend(user, 'unblock')}
                      testID={`friend-unblock-${user.userId}`}
                    />
                  }
                />
              ))}
            </View>
          </View>
        ) : null}
    </>
  );

  const dialogs = (
    <Dialog
      visible={Boolean(confirm)}
      title={
        confirm?.action === 'remove'
          ? t('social.friends.confirm.removeTitle')
          : t('social.friends.confirm.blockTitle')
      }
      subtitle={
        confirm?.action === 'remove'
          ? t('social.friends.confirm.removeBody')
          : t('social.friends.confirm.blockBody')
      }
      onClose={() => setConfirm(null)}
      dismissible={!busyUserId}
      footer={
        <>
          <Button
            label={t('common.cancel')}
            variant="ghost"
            onPress={() => setConfirm(null)}
            disabled={Boolean(busyUserId)}
          />
          <Button
            label={
              busyUserId
                ? t('social.friends.actions.working')
                : confirm?.action === 'remove'
                  ? t('social.friends.actions.remove')
                  : t('social.friends.actions.block')
            }
            variant={confirm?.action === 'remove' ? 'secondary' : 'danger'}
            onPress={() => void runConfirm()}
            loading={Boolean(busyUserId)}
            disabled={Boolean(busyUserId)}
          />
        </>
      }
    >
      {actionError ? <InlineNotice tone="danger" body={t('social.friends.actionError')} /> : null}
    </Dialog>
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
        {header}
        {content}
      </Screen>
      {dialogs}
    </>
  );
}

const styles = StyleSheet.create({
  searchCard: {
    gap: spacing.sm,
  },
  section: {
    gap: spacing.sm,
  },
  list: {
    gap: spacing.xs,
  },
});
