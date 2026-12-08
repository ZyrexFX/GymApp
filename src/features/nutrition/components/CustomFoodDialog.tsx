import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';
import {
  validateCustomFoodForm,
  type CustomFoodField,
  type CustomFoodFormValues,
} from '../lib/food';
import type { CustomFoodInput } from '../types';

const EMPTY_FORM: CustomFoodFormValues = {
  nameEn: '',
  nameId: '',
  kcal: '',
  protein: '',
  carbs: '',
  fat: '',
  fiber: '',
  servingGrams: '',
  servingLabelEn: '',
  servingLabelId: '',
};

export function CustomFoodDialog({
  visible,
  saving,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: CustomFoodInput) => Promise<{ error: Error | null }>;
}) {
  const { t } = useI18n();
  const { height } = useWindowDimensions();
  const [form, setForm] = useState<CustomFoodFormValues>(EMPTY_FORM);
  const [error, setError] = useState<CustomFoodField | null>(null);
  const [submitError, setSubmitError] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setForm(EMPTY_FORM);
    setError(null);
    setSubmitError(false);
  }, [visible]);

  function update(key: keyof CustomFoodFormValues, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setSubmitError(false);
    if (error === key || (error === 'name' && (key === 'nameEn' || key === 'nameId'))) {
      setError(null);
    }
  }

  async function submit() {
    const validation = validateCustomFoodForm(form);
    if (validation.error) {
      setError(validation.error);
      return;
    }

    const result = await onSubmit(validation.values);
    if (result.error) {
      setSubmitError(true);
      return;
    }
    onClose();
  }

  const macroError = (field: CustomFoodField) =>
    error === field ? t('nutrition.invalidMacro') : undefined;

  return (
    <Dialog
      visible={visible}
      title={t('nutrition.addTitle')}
      subtitle={t('nutrition.dialogBody')}
      onClose={onClose}
      dismissible={!saving}
      footer={
        <>
          <Button label={t('common.cancel')} variant="ghost" onPress={onClose} disabled={saving} />
          <Button
            label={saving ? t('common.saving') : t('nutrition.saveFood')}
            onPress={submit}
            loading={saving}
            disabled={saving}
          />
        </>
      }
    >
      <ScrollView
        style={{ maxHeight: Math.max(280, height * 0.58) }}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {submitError ? <InlineNotice tone="danger" body={t('errors.generic')} /> : null}
        {error === 'name' ? <InlineNotice tone="danger" body={t('nutrition.invalidName')} /> : null}

        <View style={styles.group}>
          <AppText variant="smallStrong">{t('nutrition.namesTitle')}</AppText>
          <TextField
            label={t('nutrition.nameEn')}
            value={form.nameEn}
            onChangeText={(value) => update('nameEn', value)}
            placeholder={t('nutrition.nameEnPlaceholder')}
            autoCapitalize="words"
            hint={t('nutrition.nameHint')}
          />
          <TextField
            label={t('nutrition.nameId')}
            value={form.nameId}
            onChangeText={(value) => update('nameId', value)}
            placeholder={t('nutrition.nameIdPlaceholder')}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.group}>
          <AppText variant="smallStrong">{t('nutrition.nutritionTitle')}</AppText>
          <View style={styles.fields}>
            <View style={styles.field}>
              <TextField
                label={t('nutrition.kcal')}
                value={form.kcal}
                onChangeText={(value) => update('kcal', value)}
                placeholder="120"
                keyboardType="decimal-pad"
                inputMode="decimal"
                error={error === 'kcal' ? t('nutrition.invalidKcal') : undefined}
              />
            </View>
            <View style={styles.field}>
              <TextField
                label={t('nutrition.protein')}
                value={form.protein}
                onChangeText={(value) => update('protein', value)}
                placeholder="22,5"
                keyboardType="decimal-pad"
                inputMode="decimal"
                error={macroError('protein')}
              />
            </View>
            <View style={styles.field}>
              <TextField
                label={t('nutrition.carbs')}
                value={form.carbs}
                onChangeText={(value) => update('carbs', value)}
                placeholder="0"
                keyboardType="decimal-pad"
                inputMode="decimal"
                error={macroError('carbs')}
              />
            </View>
            <View style={styles.field}>
              <TextField
                label={t('nutrition.fat')}
                value={form.fat}
                onChangeText={(value) => update('fat', value)}
                placeholder="2,6"
                keyboardType="decimal-pad"
                inputMode="decimal"
                error={macroError('fat')}
              />
            </View>
            <View style={styles.field}>
              <TextField
                label={t('nutrition.fiber')}
                value={form.fiber}
                onChangeText={(value) => update('fiber', value)}
                placeholder="0"
                keyboardType="decimal-pad"
                inputMode="decimal"
                error={macroError('fiber')}
                hint={error === 'fiber' ? undefined : t('nutrition.fiberHint')}
              />
            </View>
          </View>
        </View>

        <View style={styles.group}>
          <AppText variant="smallStrong">{t('nutrition.servingTitle')}</AppText>
          <View style={styles.fields}>
            <View style={styles.field}>
              <TextField
                label={t('nutrition.servingGrams')}
                value={form.servingGrams}
                onChangeText={(value) => update('servingGrams', value)}
                placeholder="100"
                keyboardType="decimal-pad"
                inputMode="decimal"
                error={error === 'serving' ? t('nutrition.invalidServing') : undefined}
                hint={error === 'serving' ? undefined : t('nutrition.servingGramsHint')}
              />
            </View>
            <View style={styles.field}>
              <TextField
                label={t('nutrition.servingLabelEn')}
                value={form.servingLabelEn}
                onChangeText={(value) => update('servingLabelEn', value)}
                placeholder={t('nutrition.servingLabelPlaceholderEn')}
              />
            </View>
            <View style={styles.field}>
              <TextField
                label={t('nutrition.servingLabelId')}
                value={form.servingLabelId}
                onChangeText={(value) => update('servingLabelId', value)}
                placeholder={t('nutrition.servingLabelPlaceholderId')}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  group: {
    gap: spacing.xs,
  },
  fields: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  field: {
    flexGrow: 1,
    flexBasis: 180,
    minWidth: 0,
  },
});
