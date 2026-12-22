import { LinearGradient } from 'expo-linear-gradient';
import { Icon } from '@/shared/ui/Icon';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { isSupabaseConfigured } from '@/shared/supabase/client';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { LanguageToggle } from '@/shared/ui/LanguageToggle';
import { Logo } from '@/shared/ui/Logo';
import { useResponsive } from '@/shared/ui/Screen';

export default function WelcomeScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { isDesktop } = useResponsive();

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.bgDeep, colors.bg, colors.bgGlow]}
        locations={[0, 0.6, 1]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          <View style={styles.topBar}>
            <Logo size={34} wordmarkSize={26} />
            <LanguageToggle />
          </View>

          <View style={[styles.hero, isDesktop && styles.heroDesktop]}>
            <View style={styles.heroText}>
              <AppText variant="eyebrow">{t('auth.welcome.eyebrow')}</AppText>
              <View>
                <AppText
                  variant="display"
                  style={[styles.display, isDesktop && styles.displayDesktop]}
                >
                  {t('auth.welcome.titleTop')}
                </AppText>
                <AppText
                  variant="display"
                  tone="primary"
                  style={[styles.display, isDesktop && styles.displayDesktop]}
                >
                  {t('auth.welcome.titleAccent')}
                </AppText>
                <AppText
                  variant="display"
                  style={[styles.display, isDesktop && styles.displayDesktop]}
                >
                  {t('auth.welcome.titleBottom')}
                </AppText>
              </View>
              <AppText variant="body" style={styles.subtitle}>
                {t('auth.welcome.subtitle')}
              </AppText>

              <View style={styles.actions}>
                <Button
                  label={t('auth.welcome.cta')}
                  onPress={() => router.push('/sign-up')}
                  fullWidth={!isDesktop}
                />
                <Button
                  label={t('auth.welcome.secondary')}
                  variant="ghost"
                  onPress={() => router.push('/sign-in')}
                  fullWidth={!isDesktop}
                />
              </View>

              {!isSupabaseConfigured ? (
                <InlineNotice
                  tone="warning"
                  title={t('supabase.title')}
                  body={t('supabase.body')}
                />
              ) : null}
            </View>

            <View style={[styles.features, isDesktop && styles.featuresDesktop]}>
              <Feature
                icon={<Icon name="trophy" size={22} color={colors.primary} strokeWidth={2} />}
                title={t('auth.welcome.featureRankTitle')}
                body={t('auth.welcome.featureRankDesc')}
              />
              <Feature
                icon={<Icon name="flame" size={22} color={colors.accent} strokeWidth={2} />}
                title={t('auth.welcome.featureLevelTitle')}
                body={t('auth.welcome.featureLevelDesc')}
              />
              <Feature
                icon={<Icon name="users" size={22} color={colors.primarySoft} strokeWidth={2} />}
                title={t('auth.welcome.featureTogetherTitle')}
                body={t('auth.welcome.featureTogetherDesc')}
              />
            </View>
          </View>

          <AppText variant="tiny" style={styles.footer}>
            {t('auth.welcome.footer')}
          </AppText>
        </View>
      </ScrollView>
    </View>
  );
}

function Feature({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <Card padding="md" style={styles.featureCard}>
      <View style={styles.featureIcon}>{icon}</View>
      <View style={styles.featureText}>
        <AppText variant="smallStrong">{title}</AppText>
        <AppText variant="tiny">{body}</AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgDeep,
  },
  scroll: {
    flexGrow: 1,
    padding: spacing.lg,
  },
  inner: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    flex: 1,
    gap: spacing.xl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  hero: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xl,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  heroDesktop: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxxl,
  },
  heroText: {
    flex: 1,
    gap: spacing.md,
  },
  display: {
    fontSize: 52,
    lineHeight: 50,
    letterSpacing: 0.6,
  },
  displayDesktop: {
    fontSize: 86,
    lineHeight: 80,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 17,
    lineHeight: 26,
    maxWidth: 480,
    marginTop: spacing.xs,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.md,
    maxWidth: 420,
  },
  features: {
    gap: spacing.sm,
  },
  featuresDesktop: {
    flex: 1,
    maxWidth: 420,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
  },
  featureText: {
    flex: 1,
    gap: 3,
  },
  footer: {
    textAlign: 'center',
    maxWidth: 560,
    alignSelf: 'center',
  },
});
