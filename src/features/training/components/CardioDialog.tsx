import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';
import { focusRing } from '@/shared/ui/styles';
import { validateCardioForm, type CardioFormValues } from '../lib/cardio';
import { CARDIO_TYPES, type CardioType, type SavedCardio } from '../types';

export function CardioDialog({
  visible,
  saving,
  initial,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  saving: boolean;
  initial: SavedCardio | null;
  onClose: () => void;
  onSubmit: (values: CardioFormValues & { type: CardioType }) => Promise<{ error: Error | null }>;
}) {
  const { t } = useI18n();
  const [type, setType] = useState<CardioType>('run');
  const [minutes, setMinutes] = useState('');
  const [distance, setDistance] = useState('');
  const [focusedType, setFocusedType] = useState<CardioType | null>(null);
  const [error, setError] = useState<'minutes' | 'distance' | 'generic' | null>(null);

  useEffect(() => {
    if (!visible) return;

    setType(initial?.type ?? 'run');
    setMinutes(initial ? String(initial.minutes) : '');
    setDistance(initial?.distanceKm != null ? String(initial.distanceKm) : '');
    setError(null);
  }, [initial, visible]);

  async function submit() {
    const validation = validateCardioForm({ minutes, distance });
    if (validation.error) {
      setError(validation.error === 'invalid_minutes' ? 'minutes' : 'distance');
      return;
    }

    const result = await onSubmit({ type, ...validation.values });
    if (result.error) {
      setError('generic');
      return;
    }
    onClose();
  }

  return (
    <Dialog
      visible={visible}
      title={initial ? t('training.cardio.editTitle') : t('training.cardio.addTitle')}
      subtitle={t('training.cardio.dialogBody')}
      onClose={onClose}
      dismissible={!saving}
      footer={
        <>
          <Button label={t('common.cancel')} variant="ghost" onPress={onClose} disabled={saving} />
          <Button
            label={saving ? t('common.saving') : t('training.cardio.save')}
            onPress={submit}
            loading={saving}
            disabled={saving}
          />
        </>
      }
    >
      <View style={styles.body}>
        {error === 'generic' ? <InlineNotice tone="danger" body={t('errors.generic')} /> : null}

        <View style={styles.group}>
          <AppText variant="smallStrong">{t('training.cardio.type')}</AppText>
          <View
            style={styles.types}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('training.cardio.type')}
          >
            {CARDIO_TYPES.map((option) => {
              const selected = option === type;
              return (
                <Pressable
                  key={option}
                  onPress={() => setType(option)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={t(`training.cardio.types.${option}`)}
                  onFocus={() => setFocusedType(option)}
                  onBlur={() => setFocusedType(null)}
                  style={({ pressed }) => [
                    styles.typePill,
                    selected && styles.typePillSelected,
                    pressed && !selected && styles.typePillPressed,
                    focusedType === option ? focusRing : null,
                  ]}
                >
                  <AppText
                    variant="smallStrong"
                    style={selected ? styles.typePillTextSelected : undefined}
                  >
                    {t(`training.cardio.types.${option}`)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.fields}>
          <View style={styles.field}>
            <TextField
              label={t('training.cardio.minutes')}
              value={minutes}
              onChangeText={setMinutes}
              placeholder="30"
              keyboardType="number-pad"
              inputMode="numeric"
              error={error === 'minutes' ? t('training.cardio.invalidMinutes') : undefined}
              hint={error === 'minutes' ? undefined : t('training.cardio.minutesHint')}
              required
            />
          </View>
          <View style={styles.field}>
            <TextField
              label={t('training.cardio.distance')}
              value={distance}
              onChangeText={setDistance}
              placeholder="5,0"
              keyboardType="decimal-pad"
              inputMode="decimal"
              error={error === 'distance' ? t('training.cardio.invalidDistance') : undefined}
              hint={error === 'distance' ? undefined : t('training.cardio.distanceHint')}
            />
          </View>
        </View>
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.md,
  },
  group: {
    gap: spacing.xs,
  },
  types: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  typePill: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typePillSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  typePillPressed: {
    backgroundColor: colors.surfaceRaised,
  },
  typePillTextSelected: {
    color: colors.onPrimary,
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
