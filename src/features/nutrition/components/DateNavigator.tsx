import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatLongDate } from '@/shared/i18n/format';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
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
      style={({ pressed }) => [
        styles.navButton,
        pressed && { backgroundColor: colors.surfaceSunken },
        focused ? focusRing : null,
      ]}
    >
      {children}
    </Pressable>
  );
}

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

  return (
    <Card padding="md" style={styles.card}>
      <NavButton
        label={t('nutrition.diary.previousDay')}
        onPress={() => onChange(shiftLocalDate(localDate, -1))}
      >
        <ChevronLeft size={20} color={colors.text} strokeWidth={2.2} />
      </NavButton>

      <View style={styles.center}>
        <View style={styles.dateRow}>
          <CalendarDays size={15} color={colors.primary} strokeWidth={2} />
          <AppText variant="smallStrong" numberOfLines={1}>
            {formatLongDate(dateFromLocalDate(localDate), locale)}
          </AppText>
          {isToday ? <Badge label={t('nutrition.diary.today')} tone="primary" /> : null}
        </View>
        {!isToday ? (
          <Button
            label={t('nutrition.diary.jumpToday')}
            variant="ghost"
            size="sm"
            onPress={() => onChange(today)}
          />
        ) : null}
      </View>

      <NavButton
        label={t('nutrition.diary.nextDay')}
        onPress={() => onChange(shiftLocalDate(localDate, 1))}
      >
        <ChevronRight size={20} color={colors.text} strokeWidth={2.2} />
      </NavButton>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  navButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  center: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
});
