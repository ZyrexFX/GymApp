import { useRouter } from 'expo-router';
import { Icon } from '@/shared/ui/Icon';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useBodyWeight } from '@/features/training/hooks/useBodyWeight';
import { useWorkoutSessions } from '@/features/training/hooks/useWorkoutSessions';
import { WeightPanel } from '@/features/training/components/WeightPanel';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatLongDate } from '@/shared/i18n/format';
import { isSupabaseConfigured } from '@/shared/supabase/client';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { StatTile } from '@/shared/ui/StatTile';

export default function HomeScreen() {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const weight = useBodyWeight();
  const workouts = useWorkoutSessions();
  const router = useRouter();
  const { isDesktop } = useResponsive();

  const name = profile?.display_name ?? profile?.username ?? t('home.greetingFallback');
  const weightLogged = Boolean(weight.latest);
  const workoutLogged = workouts.sessions.length > 0;
  const profileComplete = Boolean(
    profile?.gender &&
      profile?.birth_date &&
      profile?.height_cm &&
      profile?.goal &&
      profile?.activity_level &&
      profile?.onboarded_at,
  );

  return (
    <Screen>
      <PageHeader
        eyebrow={t('home.eyebrow')}
        title={t('home.greeting', { name })}
        subtitle={formatLongDate(new Date(), locale)}
      />

      {!isSupabaseConfigured ? (
        <InlineNotice
          tone="warning"
          title={t('supabase.title')}
          body={t('supabase.body')}
        />
      ) : null}

      <View style={[styles.stats, isDesktop && styles.statsDesktop]}>
        <StatTile
          label={t('home.level.label')}
          value="1"
          icon={<Icon name="star" size={16} color={colors.primary} strokeWidth={2} />}
          hint={t('home.level.hint')}
          accent
        />
        <StatTile
          label={t('home.streak.label')}
          value="0"
          unit={t('home.streak.unit')}
          icon={<Icon name="flame" size={16} color={colors.primarySoft} strokeWidth={2} />}
          hint={t('home.streak.hint')}
        />
        <StatTile
          label={t('home.rank.label')}
          value={t('home.rank.value')}
          icon={<Icon name="trophy" size={16} color={colors.accent} strokeWidth={2} />}
          hint={t('home.rank.hint')}
        />
      </View>

      <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
        <View style={styles.mainColumn}>
          <Card style={styles.startCard}>
            <SectionHeader title={t('home.start.title')} />
            <AppText variant="tiny">{t('home.start.body')}</AppText>
            <View style={styles.stepList}>
              <StartStep
                done={weightLogged}
                label={weightLogged ? t('home.start.weightDone') : t('home.start.weight')}
                onPress={() => router.push('/training')}
              />
              <StartStep
                done={profileComplete}
                label={profileComplete ? t('home.start.profileDone') : t('home.start.profile')}
                onPress={() => router.push('/profile')}
              />
              <StartStep
                done={workoutLogged}
                label={workoutLogged ? t('home.start.workoutDone') : t('home.start.workout')}
                hint={workoutLogged ? undefined : t('home.start.workoutHint')}
                onPress={() => router.push('/training')}
              />
            </View>
          </Card>

          <WeightPanel weight={weight} />

          <View style={styles.quickBlock}>
            <SectionHeader title={t('home.quick.title')} />
            <View style={styles.quickGrid}>
              <QuickLink
                href="/training"
                icon={<Icon name="train" size={18} color={colors.primary} strokeWidth={2} />}
                title={t('home.quick.training')}
                description={t('home.quick.trainingDesc')}
              />
              <QuickLink
                href="/nutrition"
                icon={<Icon name="food" size={18} color={colors.accent} strokeWidth={2} />}
                title={t('home.quick.nutrition')}
                description={t('home.quick.nutritionDesc')}
              />
              <QuickLink
                href="/rank"
                icon={<Icon name="trophy" size={18} color={colors.primarySoft} strokeWidth={2} />}
                title={t('home.quick.rank')}
                description={t('home.quick.rankDesc')}
              />
              <QuickLink
                href="/store"
                icon={<Icon name="store" size={18} color={colors.warning} strokeWidth={2} />}
                title={t('home.quick.store')}
                description={t('home.quick.storeDesc')}
              />
              <QuickLink
                href="/social"
                icon={<Icon name="users" size={18} color={colors.accentSoft} strokeWidth={2} />}
                title={t('home.quick.friends')}
                description={t('home.quick.friendsDesc')}
              />
              <QuickLink
                href="/settings"
                icon={<Icon name="settings" size={18} color={colors.textMuted} strokeWidth={2} />}
                title={t('home.quick.settings')}
                description={t('home.quick.settingsDesc')}
              />
            </View>
          </View>
        </View>

        <View style={[styles.sideColumn, isDesktop && styles.sideColumnDesktop]}>
          <Card tone="accent" style={styles.phaseCard}>
            <AppText variant="eyebrow">{t('home.phase.label')}</AppText>
            <AppText variant="small" style={styles.phaseBody}>
              {t('home.phase.body')}
            </AppText>
            <View style={styles.phaseIcon}>
              <Icon name="weight" size={22} color={colors.primary} strokeWidth={2} />
            </View>
          </Card>
        </View>
      </View>
    </Screen>
  );
}

function StartStep({
  done,
  label,
  hint,
  onPress,
}: {
  done: boolean;
  label: string;
  hint?: string;
  onPress?: () => void;
}) {
  const content = (
    <View style={styles.stepRow}>
      {done ? (
        <Icon name="check-circle" size={20} color={colors.accent} strokeWidth={2} />
      ) : (
        <Icon name="circle" size={20} color={colors.textDim} strokeWidth={2} />
      )}
      <View style={styles.stepText}>
        <AppText variant="smallStrong" style={done ? styles.stepDone : undefined}>
          {label}
        </AppText>
        {hint ? <AppText variant="tiny">{hint}</AppText> : null}
      </View>
      {onPress ? (
        <Icon name="arrow-right" size={16} color={colors.textDim} strokeWidth={2} />
      ) : null}
    </View>
  );

  if (!onPress) {
    return <View style={styles.stepRowWrap}>{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.stepRowWrap, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

function QuickLink({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  description: string;
}) {
  const router = useRouter();

  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="link"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.quickLink, pressed && styles.pressed]}
    >
      <Card tone="sunken" padding="md" style={styles.quickCard}>
        <View style={styles.quickIcon}>{icon}</View>
        <View style={styles.quickText}>
          <AppText variant="smallStrong">{title}</AppText>
          <AppText variant="tiny">{description}</AppText>
        </View>
        <Icon name="arrow-right" size={16} color={colors.textDim} strokeWidth={2} />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statsDesktop: {
    flexWrap: 'nowrap',
  },
  columns: {
    gap: spacing.lg,
  },
  columnsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  mainColumn: {
    flex: 1,
    gap: spacing.lg,
    minWidth: 0,
  },
  sideColumn: {
    width: '100%',
    gap: spacing.lg,
  },
  sideColumnDesktop: {
    width: 320,
    flexShrink: 0,
  },
  startCard: {
    gap: spacing.sm,
  },
  stepList: {
    gap: 4,
    marginTop: spacing.xs,
  },
  stepRowWrap: {
    borderRadius: radii.sm,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  stepText: {
    flex: 1,
    gap: 1,
  },
  stepDone: {
    color: colors.textMuted,
  },
  quickBlock: {
    gap: spacing.sm,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  quickLink: {
    flexGrow: 1,
    flexBasis: 220,
    borderRadius: radii.lg,
  },
  quickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 76,
  },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickText: {
    flex: 1,
    gap: 2,
  },
  phaseCard: {
    gap: spacing.sm,
    minHeight: 180,
    justifyContent: 'space-between',
  },
  phaseBody: {
    color: colors.textMuted,
    flex: 1,
  },
  phaseIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.35)',
  },
  pressed: {
    opacity: 0.85,
  },
});
