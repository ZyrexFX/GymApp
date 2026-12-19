import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { useWorkoutSessions } from '../hooks/useWorkoutSessions';
import type { SavedWorkout } from '../types';
import { WorkoutSessionCard } from './WorkoutSessionCard';

const COLLAPSED_HISTORY_COUNT = 3;

/** Riwayat sesi latihan yang selesai. Hanya tampil di tab Profil. */
export function WorkoutHistorySection() {
  const { t } = useI18n();
  const router = useRouter();
  const { sessions, loading, error, refresh, remove } = useWorkoutSessions();

  const [deleteTarget, setDeleteTarget] = useState<SavedWorkout | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const visibleSessions = expanded ? sessions : sessions.slice(0, COLLAPSED_HISTORY_COUNT);
  const canCollapse = sessions.length > COLLAPSED_HISTORY_COUNT;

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

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <AppText variant="h3">{t('training.history.title')}</AppText>
        {sessions.length > 0 ? (
          <AppText variant="tiny" tone="muted">
            {t('training.history.count', { count: sessions.length })}
          </AppText>
        ) : null}
      </View>

      {error ? (
        <Card style={styles.stack}>
          <InlineNotice tone="danger" body={t('training.history.error')} />
          <Button
            label={t('common.retry')}
            variant="secondary"
            size="sm"
            onPress={() => void refresh()}
          />
        </Card>
      ) : loading ? (
        <Card>
          <AppText variant="small" tone="muted" accessibilityLiveRegion="polite">
            {t('training.history.loading')}
          </AppText>
        </Card>
      ) : sessions.length === 0 ? (
        <Card style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="train" size={22} color={colors.primary} strokeWidth={1.9} />
          </View>
          <AppText variant="smallStrong">{t('training.history.empty')}</AppText>
          <AppText variant="small" tone="muted">
            {t('training.history.emptyBody')}
          </AppText>
        </Card>
      ) : (
        <View style={styles.listWrap}>
          <View style={styles.list}>
            {visibleSessions.map((workout) => (
              <WorkoutSessionCard
                key={workout.id}
                workout={workout}
                onOpen={() => router.push(`/workout/${workout.id}`)}
                onDelete={() => {
                  setDeleteError(null);
                  setDeleteTarget(workout);
                }}
              />
            ))}
          </View>
          {canCollapse ? (
            <Pressable
              onPress={() => setExpanded((current) => !current)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={
                expanded
                  ? t('training.history.showLess')
                  : t('training.history.showAll', { count: sessions.length })
              }
              testID="workout-history-toggle"
              style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]}
            >
              <AppText variant="smallStrong" tone="primary">
                {expanded
                  ? t('training.history.showLess')
                  : t('training.history.showAll', { count: sessions.length })}
              </AppText>
              <View style={[styles.toggleChevron, expanded && styles.toggleChevronOpen]}>
                <Icon name="chevron-down" size={16} color={colors.primary} strokeWidth={2.4} />
              </View>
            </Pressable>
          ) : null}
        </View>
      )}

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
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  stack: {
    gap: spacing.sm,
  },
  empty: {
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.24)',
    backgroundColor: colors.limeSurface,
    marginBottom: 2,
  },
  listWrap: {
    gap: spacing.sm,
  },
  list: {
    gap: spacing.xs,
  },
  toggle: {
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
  togglePressed: {
    backgroundColor: colors.surfaceRaised,
  },
  toggleChevron: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleChevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
});
