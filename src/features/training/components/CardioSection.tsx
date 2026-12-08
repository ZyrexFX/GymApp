import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { useCardioLogs } from '../hooks/useCardioLogs';
import type { SavedCardio } from '../types';
import { CardioCard } from './CardioCard';
import { CardioDialog } from './CardioDialog';

export function CardioSection() {
  const { t } = useI18n();
  const { logs, loading, saving, error, save, remove } = useCardioLogs();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SavedCardio | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedCardio | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
    <View style={styles.section}>
      <SectionHeader
        title={t('training.cardio.title')}
        action={
          logs.length > 0 ? (
            <Badge label={t('training.cardio.count', { count: logs.length })} tone="neutral" />
          ) : undefined
        }
      />
      <View style={styles.intro}>
        <AppText variant="tiny" style={styles.introText}>
          {t('training.cardio.description')}
        </AppText>
        <Button
          label={t('training.cardio.add')}
          variant="secondary"
          size="sm"
          icon={<Plus size={15} color={colors.text} strokeWidth={2.4} />}
          onPress={openCreate}
        />
      </View>

      {error ? (
        <InlineNotice tone="danger" body={t('errors.generic')} />
      ) : loading ? (
        <AppText variant="small" tone="muted">
          {t('common.loading')}
        </AppText>
      ) : logs.length === 0 ? (
        <AppText variant="tiny">{t('training.cardio.empty')}</AppText>
      ) : (
        <View style={styles.list}>
          {logs.map((log) => (
            <CardioCard
              key={log.id}
              log={log}
              onEdit={() => openEdit(log)}
              onDelete={() => {
                setDeleteError(null);
                setDeleteTarget(log);
              }}
            />
          ))}
        </View>
      )}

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
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 12,
  },
  intro: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  introText: {
    flex: 1,
    minWidth: 160,
  },
  list: {
    gap: 10,
  },
});
