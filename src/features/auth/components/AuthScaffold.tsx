import { LinearGradient } from 'expo-linear-gradient';
import { Icon } from '@/shared/ui/Icon';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, layout, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { LanguageToggle } from '@/shared/ui/LanguageToggle';
import { Logo } from '@/shared/ui/Logo';

export function AuthScaffold({
  eyebrow,
  title,
  subtitle,
  backTo,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  backTo?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const { t } = useI18n();
  const router = useRouter();
  const isDesktop = width >= layout.desktopBreakpoint;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.bgDeep, colors.bg, colors.bgGlow]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={[styles.scroll, isDesktop && styles.scrollDesktop]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.grid, isDesktop && styles.gridDesktop]}>
          {isDesktop ? (
            <View style={styles.brandPane}>
              <Logo size={42} wordmarkSize={34} />
              <AppText variant="display" style={styles.brandTitle}>
                TRAIN.{'\n'}RANK UP.{'\n'}REPEAT.
              </AppText>
              <AppText variant="body" style={styles.brandBody}>
                {t('auth.welcome.subtitle')}
              </AppText>
              <View style={styles.brandRule} />
              <AppText variant="eyebrow">{t('auth.welcome.eyebrow')}</AppText>
              <AppText variant="small" style={styles.brandNote}>
                {t('auth.welcome.footer')}
              </AppText>
            </View>
          ) : null}

          <View style={styles.formPane}>
            <View style={styles.topRow}>
              {backTo ? (
                <Pressable
                  onPress={() => router.replace(backTo)}
                  accessibilityRole="button"
                  accessibilityLabel={t('common.back')}
                  style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
                >
                  <Icon name="arrow-left" size={20} color={colors.textMuted} strokeWidth={2} />
                  <AppText variant="smallStrong">{t('common.back')}</AppText>
                </Pressable>
              ) : !isDesktop ? (
                <Logo size={28} wordmarkSize={22} />
              ) : null}
              <View style={styles.language}>
                <LanguageToggle />
              </View>
            </View>

            <Card tone="raised" style={styles.card}>
              <View style={styles.heading}>
                <AppText variant="eyebrow">{eyebrow}</AppText>
                <AppText variant="h1">{title}</AppText>
                <AppText variant="small" style={styles.subtitle}>
                  {subtitle}
                </AppText>
              </View>
              {children}
            </Card>

            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export const authStyles = StyleSheet.create({
  form: {
    gap: spacing.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  link: {
    minHeight: 40,
    justifyContent: 'center',
  },
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgDeep,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  scrollDesktop: {
    paddingVertical: spacing.xxl,
  },
  grid: {
    width: '100%',
    maxWidth: 1060,
    alignSelf: 'center',
    gap: spacing.xl,
  },
  gridDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xxxl,
  },
  brandPane: {
    flex: 1,
    maxWidth: 480,
    gap: spacing.md,
  },
  brandTitle: {
    fontSize: 64,
    lineHeight: 60,
    letterSpacing: 1,
  },
  brandBody: {
    color: colors.textMuted,
    fontSize: 17,
    lineHeight: 26,
    maxWidth: 420,
  },
  brandRule: {
    height: 2,
    width: 64,
    backgroundColor: colors.primary,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  brandNote: {
    maxWidth: 380,
  },
  formPane: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 44,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 8,
    marginLeft: -8,
    borderRadius: radii.sm,
  },
  language: {
    marginLeft: 'auto',
  },
  pressed: {
    opacity: 0.8,
  },
  card: {
    gap: spacing.lg,
    padding: spacing.lg,
  },
  heading: {
    gap: 6,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
  },
  footer: {
    alignItems: 'center',
  },
});
