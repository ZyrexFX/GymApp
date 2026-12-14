import { useRouter } from 'expo-router';
import { MessageSquare, ShieldCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { ProfileCard } from '@/features/profile/components/ProfileCard';
import { RewardSummary } from '@/features/profile/components/RewardSummary';
import { usePublicProfileCard } from '@/features/profile/hooks/usePublicProfileCard';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { EmptyState } from '@/shared/ui/EmptyState';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { SectionHeader } from '@/shared/ui/SectionHeader';

export default function ProfileScreen() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const { card, avatarUrl, loading, error } = usePublicProfileCard(profile?.id);
  const router = useRouter();
  const { isDesktop } = useResponsive();

  return (
    <Screen>
      <PageHeader
        eyebrow={t('profile.eyebrow')}
        title={t('profile.title')}
        subtitle={t('profile.description')}
        action={
          <Button
            label={t('profile.public.viewProfile')}
            variant="secondary"
            size="sm"
            disabled={!profile}
            onPress={() => profile && router.push(`/u/${profile.id}`)}
          />
        }
      />

      <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
        <View style={styles.main}>
          <View style={styles.section}>
            <SectionHeader title={t('profile.yourCard')} />
            {loading ? (
              <Card>
                <AppText variant="small" tone="dim">
                  {t('profile.public.loading')}
                </AppText>
              </Card>
            ) : card ? (
              <ProfileCard card={card} avatarUrl={avatarUrl} />
            ) : (
              <Card>
                <AppText variant="small">{t('profile.statusBody')}</AppText>
              </Card>
            )}
          </View>

          {error ? <InlineNotice tone="danger" body={t('errors.generic')} /> : null}

          <View style={styles.section}>
            <SectionHeader title={t('profile.postsTitle')} />
            <EmptyState
              icon={<MessageSquare size={26} color={colors.textMuted} strokeWidth={2} />}
              title={t('profile.postsTitle')}
              body={t('profile.postsEmpty')}
            />
          </View>
        </View>

        <View style={[styles.side, isDesktop && styles.sideDesktop]}>
          <RewardSummary />
          <Card tone="sunken" style={styles.privacyCard}>
            <View style={styles.privacyHead}>
              <ShieldCheck size={18} color={colors.accent} strokeWidth={2} />
              <AppText variant="smallStrong">{t('settings.privacy.title')}</AppText>
            </View>
            <AppText variant="tiny" style={styles.privacyBody}>
              {t('profile.publicNote')}
            </AppText>
          </Card>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  columns: {
    gap: spacing.lg,
  },
  columnsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  main: {
    flex: 1,
    gap: spacing.lg,
    minWidth: 0,
  },
  side: {
    width: '100%',
    gap: spacing.lg,
  },
  sideDesktop: {
    width: 360,
    flexShrink: 0,
  },
  section: {
    gap: spacing.sm,
  },
  privacyCard: {
    gap: spacing.sm,
  },
  privacyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  privacyBody: {
    color: colors.textMuted,
    lineHeight: 19,
  },
});
