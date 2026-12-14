import { useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate } from '@/shared/i18n/format';
import { colors, fonts, radii } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { focusRing } from '@/shared/ui/styles';
import { dateFromLocalDate, shiftLocalDate } from '../lib/diary';

function NavButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={4}
      style={({ pressed }) => [
        styles.navButton,
        pressed && { backgroundColor: colors.surfaceRaised },
        focused ? focusRing : null,
      ]}
    >
      {children}
    </Pressable>
  );
}

/**
 * Kontrol tanggal ringkas untuk header kartu progres. Tanggal yang sedang
 * dibuka ditampilkan sebagai pil; ketuk pil untuk kembali ke hari ini.
 */
export function DateNavigator({
  localDate,
  today,
  onChange,
}: {
  localDate: string;
  today: string;
  onChange: (localDate: string) => void;
}) {
  const { t, locale } = useI18n();
  const isToday = localDate === today;
  const label = formatDate(dateFromLocalDate(localDate), locale, {
    day: 'numeric',
    month: 'short',
  });

  return (
    <View style={[styles.pill, !isToday && styles.pillPast]}>
      <NavButton
        label={t('nutrition.diary.previousDay')}
        onPress={() => onChange(shiftLocalDate(localDate, -1))}
      >
        <Icon name="arrow-left" size={14} color={colors.textMuted} strokeWidth={2.2} />
      </NavButton>

      <Pressable
        onPress={() => onChange(today)}
        disabled={isToday}
        accessibilityRole={isToday ? undefined : 'button'}
        accessibilityLabel={isToday ? label : t('nutrition.diary.jumpToday')}
        style={styles.dateLabel}
      >
        <AppText variant="tiny" style={isToday ? styles.todayText : styles.pastText}>
          {isToday ? `${t('nutrition.diary.today')} · ${label}` : label}
        </AppText>
      </Pressable>

      <NavButton
        label={t('nutrition.diary.nextDay')}
        onPress={() => onChange(shiftLocalDate(localDate, 1))}
      >
        <Icon name="arrow-right" size={14} color={colors.textMuted} strokeWidth={2.2} />
      </NavButton>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.28)',
    backgroundColor: colors.limeSurface,
    paddingHorizontal: 2,
  },
  pillPast: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  navButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  dateLabel: {
    paddingHorizontal: 4,
    minHeight: 30,
    justifyContent: 'center',
  },
  todayText: {
    color: colors.primary,
    fontFamily: fonts.bodySemiBold,
  },
  pastText: {
    color: colors.textMuted,
    fontFamily: fonts.bodySemiBold,
  },
});
