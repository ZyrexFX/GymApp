import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { TextField } from '@/shared/ui/TextField';

export function PresetNameDialog({
  visible,
  title,
  subtitle,
  initialValue,
  confirmLabel,
  saving,
  onClose,
  onSubmit,
  onDelete,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  initialValue: string;
  confirmLabel: string;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (name: string) => void;
  onDelete?: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setName(initialValue);
      setError(null);
    }
  }, [visible, initialValue]);

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('training.presets.nameRequired'));
      return;
    }
    onSubmit(trimmed);
  }

  return (
    <Dialog
      visible={visible}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      dismissible={!saving}
      footer={
        <>
          <Button
            label={t('common.cancel')}
            variant="ghost"
            onPress={onClose}
            disabled={saving}
          />
          <Button
            label={confirmLabel}
            onPress={submit}
            loading={saving}
            disabled={saving}
          />
        </>
      }
    >
      <TextField
        label={t('training.presets.nameLabel')}
        value={name}
        onChangeText={(value) => {
          setName(value);
          setError(null);
        }}
        placeholder={t('training.presets.namePlaceholder')}
        error={error ?? undefined}
        maxLength={60}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {onDelete ? (
        <View style={{ gap: 6 }}>
          <Button
            label={t('training.presets.delete')}
            variant="ghost"
            size="sm"
            onPress={onDelete}
            disabled={saving}
          />
          <AppText variant="tiny" style={{ textAlign: 'center' }}>
            {t('training.presets.deleteBody', { name: initialValue })}
          </AppText>
        </View>
      ) : null}
    </Dialog>
  );
}
