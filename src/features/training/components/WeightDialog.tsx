import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { parseWeightKg } from '@/shared/lib/number';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';

export function WeightDialog({
  visible,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: (weightKg: number) => Promise<{ error: Error | null }>;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setValue('');
      setError(null);
    }
  }, [visible]);

  async function submit() {
    const parsed = parseWeightKg(value);
    if (parsed === null) {
      setError(t('weight.invalid'));
      return;
    }

    const result = await onSave(parsed);
    if (result.error) {
      setError(t('errors.generic'));
      return;
    }
    onClose();
  }

  return (
    <Dialog
      visible={visible}
      title={t('weight.addTitle')}
      onClose={onClose}
      footer={
        <>
          <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
          <Button
            label={saving ? t('common.saving') : t('weight.save')}
            onPress={submit}
            loading={saving}
            disabled={saving}
          />
        </>
      }
    >
      <View style={{ gap: 12 }}>
        {error ? <InlineNotice tone="danger" body={error} /> : null}
        <TextField
          label={t('weight.inputLabel')}
          value={value}
          onChangeText={setValue}
          placeholder="70,5"
          keyboardType="decimal-pad"
          inputMode="decimal"
          hint={t('weight.helper')}
          autoFocus
          onSubmitEditing={submit}
          returnKeyType="done"
        />
        <AppText variant="tiny">{t('weight.helper')}</AppText>
      </View>
    </Dialog>
  );
}
