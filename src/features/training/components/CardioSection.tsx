import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber, toLocalDateString } from '@/shared/i18n/format';
import { colors, fonts, radii } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { useCardioLogs } from '../hooks/useCardioLogs';
import type { CardioType, SavedCardio } from '../types';
import { CardioDialog } from './CardioDialog';

const TYPE_ICONS: Record<CardioType, IconName> = {
  walk: 'walk',
  run: 'run',
  cycle: 'cycle',
  swim: 'swim',
  row: 'row',
  other: 'timer',
};

/** Kartu cardio ringkas: total menit hari ini, daftar singkat, dan dialog catat. */
export function CardioSection() {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const timezone = profile?.timezone ?? 'UTC';
  const today = toLocalDateString(new Date(), timezone);
  const { logs, loading, saving, error, save, remove } = useCardioLogs();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SavedCardio | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedCardio | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const todayLogs = logs.filter((log) => log.localDate === today);
  const totalMinutes = todayLogs.reduce((total, log) => total + log.minutes, 0);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(log: SavedCardio) {
    setEditing(log);
    setDialogOpen(true);
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setDeleteError(null);
    const result = await remove(deleteTarget);
    setDeleting(false);

    if (result.error) {
      setDeleteError(t('training.cardio.deleteError'));
      return;
    }
    setDeleteTarget(null);
  }

  return (
    <>
      <View style={styles.card}>
        <Pressable
          onPress={openCreate}
          accessibilityRole="button"
          accessibilityLabel={t('training.cardio.add')}
          style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        >
          <View style={styles.head}>
            <AppText style={styles.label}>{t('training.cardio.title')}</AppText>
            <Icon name="plus" size={15} color={colors.textMuted} strokeWidth={2.2} />
          </View>
          <View style={styles.valueRow}>
            <AppText style={styles.value}>
              {loading ? '…' : formatNumber(totalMinutes, locale)}
            </AppText>
            <AppText style={styles.unit}>{t('units.min')}</AppText>
          </View>
        </Pressable>

        {error ? (
          <InlineNotice tone="danger" body={t('errors.generic')} />
        ) : todayLogs.length > 0 ? (
          <View style={styles.logs}>
            {todayLogs.slice(0, 3).map((log) => (
              <View key={log.id} style={styles.logRow}>
                <Pressable
                  onPress={() => openEdit(log)}
                  accessibilityRole="button"
                  accessibilityLabel={t('training.cardio.editTitle')}
                  style={({ pressed }) => [styles.logMain, pressed && styles.pressed]}
                >
                  <Icon name={TYPE_ICONS[log.type]} size={13} color={colors.textMuted} strokeWidth={2} />
                  <AppText style={styles.logText} numberOfLines={1}>
                    {t(`training.cardio.types.${log.type}`)}
                  </AppText>
                  <AppText style={styles.logMeta}>
                    {t('training.cardio.minutesValue', { minutes: log.minutes })}
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setDeleteError(null);
                    setDeleteTarget(log);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('training.cardio.delete')}
                  style={({ pressed }) => [styles.logRemove, pressed && styles.pressed]}
                >
                  <Icon name="close" size={12} color={colors.textDim} strokeWidth={2} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <CardioDialog
        visible={dialogOpen}
        saving={saving}
        initial={editing}
        onClose={() => setDialogOpen(false)}
        onSubmit={(values) =>
          save({
            ...values,
            existing: editing,
          })
        }
      />

      <Dialog
        visible={Boolean(deleteTarget)}
        title={t('training.cardio.deleteTitle')}
        subtitle={t('training.cardio.deleteBody')}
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
              label={deleting ? t('training.cardio.deleting') : t('training.cardio.delete')}
              variant="danger"
              onPress={() => void confirmDelete()}
              loading={deleting}
              disabled={deleting}
            />
          </>
        }
      >
        {deleteError ? <InlineNotice tone="danger" body={deleteError} /> : null}
        <AppText variant="tiny">{t('training.cardio.deleteEventHint')}</AppText>
      </Dialog>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    gap: 8,
    padding: 14,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  main: {
    gap: 4,
    borderRadius: radii.sm,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  value: {
    fontFamily: fonts.bodyBold,
    fontSize: 20,
    lineHeight: 24,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
  logs: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
    gap: 2,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.sm,
  },
  logMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 3,
    borderRadius: radii.sm,
  },
  logText: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.textMuted,
  },
  logMeta: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.textDim,
  },
  logRemove: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
});
