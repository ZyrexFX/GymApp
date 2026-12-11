import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { UserRoundX } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { ProfilePosts } from '@/features/feed/components/ProfilePosts';
import { FriendActions } from '@/features/profile/components/FriendActions';
import { ProfileCard } from '@/features/profile/components/ProfileCard';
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

export default function PublicProfileScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const userId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { t } = useI18n();
  const { profile } = useAuth();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const { card, avatarUrl, loading, error, refresh } = usePublicProfileCard(userId);
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  const isSelf = Boolean(profile?.id && profile.id === userId);

  return (
    <Screen>
      <PageHeader
        eyebrow={t('profile.public.eyebrow')}
        title={(!loading && (card?.display_name ?? card?.username)) || t('profile.public.eyebrow')}
        subtitle={!loading && card ? `@${card.username}` : undefined}
        action={
          <Button
            label={t('profile.public.back')}
            variant="secondary"
            size="sm"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        }
      />

      {loading ? (
        <Card>
          <AppText variant="small" tone="dim">
            {t('profile.public.loading')}
          </AppText>
        </Card>
      ) : error ? (
        <InlineNotice tone="danger" body={t('errors.generic')} />
      ) : !card ? (
        <EmptyState
          icon={<UserRoundX size={26} color={colors.textMuted} strokeWidth={2} />}
          title={t('profile.public.notFoundTitle')}
          body={t('profile.public.notFoundBody')}
          actionLabel={t('notFound.action')}
          onAction={() => router.replace('/')}
        />
      ) : (
        <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
          <View style={styles.main}>
            <ProfileCard card={card} avatarUrl={avatarUrl} />
            <ProfilePosts userId={card.user_id} isSelf={isSelf} />
          </View>
          <View style={[styles.side, isDesktop && styles.sideDesktop]}>
            {isSelf ? (
              <Card>
                <AppText variant="smallStrong">{t('profile.yourCard')}</AppText>
                <AppText variant="tiny" style={styles.selfNote}>
                  {t('profile.publicNote')}
                </AppText>
              </Card>
            ) : (
              <FriendActions userId={card.user_id} isFriend={false} isBlocked={false} />
            )}
          </View>
        </View>
      )}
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
    minWidth: 0,
    maxWidth: 560,
    gap: spacing.lg,
  },
  side: {
    width: '100%',
    gap: spacing.md,
  },
  sideDesktop: {
    width: 360,
    flexShrink: 0,
  },
  selfNote: {
    marginTop: 4,
    color: colors.textMuted,
  },
});
