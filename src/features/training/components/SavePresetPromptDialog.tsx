import { useEffect, useState } from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';

export function SavePresetPromptDialog({
  visible,
  initialName,
  saving,
  serverError,
  onSkip,
  onSubmit,
}: {
  visible: boolean;
  initialName: string;
  saving: boolean;
  serverError: string | null;
  onSkip: () => void;
  onSubmit: (name: string) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName(initialName);
    setError(null);
  }, [visible, initialName]);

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
      title={t('training.finishPrompt.title')}
      subtitle={t('training.finishPrompt.body')}
      onClose={onSkip}
      dismissible={!saving}
      footer={
        <>
          <Button
            label={t('training.finishPrompt.skip')}
            variant="ghost"
            onPress={onSkip}
            disabled={saving}
          />
          <Button
            label={saving ? t('training.finishPrompt.saving') : t('training.finishPrompt.save')}
            onPress={submit}
            loading={saving}
            disabled={saving}
          />
        </>
      }
    >
      {serverError ? <InlineNotice tone="danger" body={serverError} /> : null}
      <TextField
        label={t('training.finishPrompt.nameLabel')}
        value={name}
        onChangeText={(value) => {
          setName(value);
          setError(null);
        }}
        placeholder={t('training.finishPrompt.namePlaceholder')}
        error={error ?? undefined}
        maxLength={60}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={submit}
      />
    </Dialog>
  );
}
