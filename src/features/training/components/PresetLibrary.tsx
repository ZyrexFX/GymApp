import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { webInputReset } from '@/shared/ui/styles';
import { summaryOfPreset } from '../lib/workoutPresets';
import type { WorkoutPreset } from '../types';

export function PresetLibrary({
  presets,
  loading,
  onCreate,
  onUse,
  onStart,
  onEdit,
  onDuplicate,
}: {
  presets: WorkoutPreset[];
  loading: boolean;
  onCreate: () => void;
  onUse: (preset: WorkoutPreset) => void;
  onStart?: (preset: WorkoutPreset) => void;
  onEdit: (preset: WorkoutPreset) => void;
  onDuplicate: (preset: WorkoutPreset) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return presets;
    return presets.filter((preset) => preset.name.toLowerCase().includes(query));
  }, [presets, search]);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <AppText style={styles.title}>{t('training.presets.libraryTitle')}</AppText>
        <AppText style={styles.count}>
          {t('training.presets.savedCount', { count: presets.length })}
        </AppText>
      </View>

      <View style={styles.search}>
        <Icon name="search" size={16} color={colors.textDim} strokeWidth={2} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('training.presets.searchPlaceholder')}
          placeholderTextColor={colors.textDim}
          accessibilityLabel={t('training.presets.searchPlaceholder')}
          style={[styles.searchInput, webInputReset]}
        />
      </View>

      {loading ? (
        <AppText variant="small" tone="muted">
          {t('common.loading')}
        </AppText>
      ) : presets.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="routines" size={22} color={colors.textDim} strokeWidth={1.8} />
          <AppText variant="small" tone="muted" style={styles.emptyText}>
            {t('training.presets.empty')}
          </AppText>
          <Pressable
            onPress={onCreate}
            accessibilityRole="button"
            accessibilityLabel={t('training.presets.create')}
            style={({ pressed }) => [styles.emptyAction, pressed && styles.pressed]}
          >
            <AppText style={styles.emptyActionText}>{t('training.presets.create')}</AppText>
          </Pressable>
        </View>
      ) : filtered.length === 0 ? (
        <AppText variant="small" tone="muted">
          {t('training.presets.emptySearch')}
        </AppText>
      ) : (
        <View style={styles.list}>
          {filtered.map((preset) => {
            const summary = summaryOfPreset(preset);
            return (
              <View key={preset.id} style={styles.row}>
                <View style={styles.iconBox}>
                  <Icon name="train" size={17} color={colors.primary} strokeWidth={2.2} />
                </View>
                <View style={styles.rowText}>
                  <AppText variant="smallStrong" numberOfLines={1}>
                    {preset.name}
                  </AppText>
                  <AppText style={styles.meta}>
                    {t('training.presets.meta', {
                      exercises: summary.exerciseCount,
                      sets: summary.setCount,
                    })}
                  </AppText>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    onPress={() => onEdit(preset)}
                    accessibilityRole="button"
                    accessibilityLabel={t('training.presets.editNamed', { name: preset.name })}
                    style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}
                  >
                    <AppText style={styles.textActionLabel}>{t('training.presets.edit')}</AppText>
                  </Pressable>
                  <Pressable
                    onPress={() => onDuplicate(preset)}
                    accessibilityRole="button"
                    accessibilityLabel={t('training.presets.duplicateNamed', {
                      name: preset.name,
                    })}
                    style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}
                  >
                    <AppText style={styles.textActionLabel}>
                      {t('training.presets.duplicate')}
                    </AppText>
                  </Pressable>
                  <Pressable
                    onPress={() => onUse(preset)}
                    accessibilityRole="button"
                    accessibilityLabel={t('training.presets.useNamed', { name: preset.name })}
                    style={({ pressed }) => [styles.useAction, pressed && styles.usePressed]}
                  >
                    <AppText style={styles.useLabel}>{t('training.presets.use')}</AppText>
                  </Pressable>
                  {onStart ? (
                    <Pressable
                      onPress={() => onStart(preset)}
                      accessibilityRole="button"
                      accessibilityLabel={t('training.presets.startNamed', {
                        name: preset.name,
                      })}
                      style={({ pressed }) => [
                        styles.startAction,
                        pressed && styles.startPressed,
                      ]}
                    >
                      <Icon name="play" size={13} color={colors.onPrimary} strokeWidth={2.2} />
                      <AppText style={styles.startLabel}>{t('training.presets.start')}</AppText>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      )}

      <AppText style={styles.note}>{t('training.presets.libraryNote')}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: colors.text,
  },
  count: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
  },
  search: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    padding: 0,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  list: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 6,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
    flexWrap: 'wrap',
  },
  iconBox: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.limeSurface,
  },
  rowText: {
    flex: 1,
    minWidth: 120,
    gap: 1,
  },
  meta: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  textAction: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: radii.sm,
  },
  textActionLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text,
  },
  useAction: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginLeft: 2,
    borderRadius: radii.sm,
    backgroundColor: colors.limeSurface,
  },
  usePressed: {
    backgroundColor: colors.limeSurfaceSoft,
  },
  useLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
  },
  startAction: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    marginLeft: 2,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
  },
  startPressed: {
    backgroundColor: colors.primarySoft,
  },
  startLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.onPrimary,
  },
  pressed: {
    backgroundColor: colors.surfaceRaised,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
  },
  emptyText: {
    textAlign: 'center',
    maxWidth: 320,
  },
  emptyAction: {
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.sm,
    backgroundColor: colors.limeSurface,
  },
  emptyActionText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
  },
  note: {
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: colors.textDim,
  },
});
