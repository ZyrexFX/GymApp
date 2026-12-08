import { useRouter } from 'expo-router';
import { Dumbbell, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { EmptyState } from '@/shared/ui/EmptyState';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { useBodyWeight } from '../hooks/useBodyWeight';
import { useWorkoutDrafts } from '../hooks/useWorkoutDrafts';
import { useWorkoutSessions } from '../hooks/useWorkoutSessions';
import type { SavedWorkout, WorkoutDraft } from '../types';
import { CardioSection } from './CardioSection';
import { WeightPanel } from './WeightPanel';
import { WorkoutDraftCard } from './WorkoutDraftCard';
import { WorkoutSessionCard } from './WorkoutSessionCard';

export function TrainingScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const weight = useBodyWeight();
  const { sessions, loading, error, refresh: refreshSessions, remove } = useWorkoutSessions();
  const {
    drafts,
    loading: draftsLoading,
    syncing,
    error: draftError,
    syncDraft,
    syncAll,
    discard,
  } = useWorkoutDrafts();

  const [deleteTarget, setDeleteTarget] = useState<SavedWorkout | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [discardTarget, setDiscardTarget] = useState<WorkoutDraft | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setDeleteError(null);
    const result = await remove(deleteTarget);
    setDeleting(false);

    if (result.error) {
      setDeleteError(t('training.deleteError'));
      return;
    }
    setDeleteTarget(null);
  }

  async function handleSync(draft: WorkoutDraft) {
    setSyncingId(draft.id);
    const result = await syncDraft(draft);
    setSyncingId(null);
    if (!result.error) await refreshSessions();
  }

  async function handleSyncAll() {
    const result = await syncAll();
    if (result.synced > 0) await refreshSessions();
  }

  return (
    <>
      <Screen>
        <PageHeader
          eyebrow={t('training.eyebrow')}
          title={t('training.title')}
          subtitle={t('training.description')}
          action={
            <Button
              label={t('training.newSession')}
              icon={<Plus size={17} color={colors.onPrimary} strokeWidth={2.4} />}
              onPress={() => router.push('/workout/new')}
            />
          }
        />

        {!isDesktop ? <WeightPanel weight={weight} /> : null}

        <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
          <View style={styles.main}>
            {drafts.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader
                  title={t('training.pendingTitle')}
                  action={
                    <Button
                      label={syncing ? t('training.syncing') : t('training.syncAll')}
                      variant="ghost"
                      size="sm"
                      loading={syncing}
                      disabled={syncing}
                      onPress={() => void handleSyncAll()}
                    />
                  }
                />
                <AppText variant="tiny">{t('training.pendingBody')}</AppText>
                {draftError ? <InlineNotice tone="warning" body={t('training.syncError')} /> : null}
                {drafts.map((draft) => (
                  <WorkoutDraftCard
                    key={draft.id}
                    draft={draft}
                    syncing={syncing || syncingId === draft.id}
                    onOpen={() => router.push(`/workout/${draft.id}`)}
                    onSync={() => void handleSync(draft)}
                    onDiscard={() => setDiscardTarget(draft)}
                  />
                ))}
              </View>
            ) : null}

            <View style={styles.section}>
              <SectionHeader
                title={t('training.recent')}
                action={
                  sessions.length > 0 ? (
                    <Badge
                      label={t('training.sessionCount', { count: sessions.length })}
                      tone="neutral"
                    />
                  ) : undefined
                }
              />

              {error ? (
                <InlineNotice tone="danger" body={t('errors.generic')} />
              ) : loading || draftsLoading ? (
                <AppText variant="small" tone="muted">
                  {t('common.loading')}
                </AppText>
              ) : sessions.length === 0 ? (
                <EmptyState
                  icon={<Dumbbell size={30} color={colors.primary} strokeWidth={2} />}
                  title={t('training.noSessions')}
                  body={t('training.noSessionsBody')}
                  actionLabel={t('training.startSession')}
                  onAction={() => router.push('/workout/new')}
                />
              ) : (
                sessions.map((workout) => (
                  <WorkoutSessionCard
                    key={workout.id}
                    workout={workout}
                    onOpen={() => router.push(`/workout/${workout.id}`)}
                    onDelete={() => {
                      setDeleteError(null);
                      setDeleteTarget(workout);
                    }}
                  />
                ))
              )}
            </View>

            <CardioSection />
          </View>

          {isDesktop ? (
            <View style={styles.side}>
              <WeightPanel weight={weight} />
            </View>
          ) : null}
        </View>
      </Screen>

      <Dialog
        visible={Boolean(deleteTarget)}
        title={t('training.deleteTitle')}
        subtitle={t('training.deleteBody', {
          name: deleteTarget?.name ?? t('training.defaultName'),
        })}
        onClose={() => setDeleteTarget(null)}
        dismissible={!deleting}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setDeleteTarget(null)}
              disabled={deleting}
            />
            <Button
              label={deleting ? t('training.deleting') : t('training.deleteSession')}
              variant="danger"
              onPress={() => void confirmDelete()}
              loading={deleting}
              disabled={deleting}
            />
          </>
        }
      >
        {deleteError ? <InlineNotice tone="danger" body={deleteError} /> : null}
        <AppText variant="tiny">{t('training.deleteEventHint')}</AppText>
      </Dialog>

      <Dialog
        visible={Boolean(discardTarget)}
        title={t('training.discardTitle')}
        subtitle={t('training.discardBody')}
        onClose={() => setDiscardTarget(null)}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setDiscardTarget(null)}
            />
            <Button
              label={t('training.discard')}
              variant="danger"
              onPress={() => {
                if (discardTarget) void discard(discardTarget.id);
                setDiscardTarget(null);
              }}
            />
          </>
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  columns: {
    gap: spacing.lg,
  },
  columnsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  main: {
    flex: 1,
    gap: spacing.xl,
    minWidth: 0,
  },
  section: {
    gap: spacing.sm,
  },
  side: {
    width: 340,
    flexShrink: 0,
    gap: spacing.lg,
  },
});
