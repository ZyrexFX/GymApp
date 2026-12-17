import { useFocusEffect, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ProfilePosts } from '@/features/feed/components/ProfilePosts';
import { ProfileDecorationsCard } from '@/features/profile/components/ProfileDecorationsCard';
import { ProfileHero } from '@/features/profile/components/ProfileHero';
import {
  ProfilePickerDialog,
  type PickerView,
} from '@/features/profile/components/ProfilePickerDialog';
import { ProfilePrivacyCard } from '@/features/profile/components/ProfilePrivacyCard';
import { ProfileShortcuts } from '@/features/profile/components/ProfileShortcuts';
import { ProfileShowcase } from '@/features/profile/components/ProfileShowcase';
import { RewardSummary } from '@/features/profile/components/RewardSummary';
import { StreakBonusCard } from '@/features/profile/components/StreakBonusCard';
import { useProfileCollection } from '@/features/profile/hooks/useProfileCollection';
import { usePublicProfileCard } from '@/features/profile/hooks/usePublicProfileCard';
import type { AchievementSlot, CosmeticSlot } from '@/features/profile/lib/profileItems';
import { WorkoutHistorySection } from '@/features/training/components/WorkoutHistorySection';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { uploadAvatar } from '@/shared/lib/image';
import { supabase } from '@/shared/supabase/client';
import { spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';

export default function ProfileScreen() {
  const { t } = useI18n();
  const { profile, updateProfile } = useAuth();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const { card, avatarUrl, loading: cardLoading, error: cardError, refresh } =
    usePublicProfileCard(profile?.id);
  const { items, rewards, loading: itemsLoading, error: itemsError, reload } =
    useProfileCollection();

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ view: PickerView; openerId: string } | null>(null);
  const acting = useRef(false);

  const cosmetics = (card?.cosmetics ?? {}) as Record<string, string>;
  const dialogBusy = busy && Boolean(dialog);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      void reload(controller.signal).then(() => {
        if (!controller.signal.aborted) return refresh();
      });
      return () => controller.abort();
    }, [reload, refresh]),
  );

  async function change(slot: CosmeticSlot | AchievementSlot, item: string | null) {
    if (!supabase || !profile || acting.current) return;
    acting.current = true;
    setBusy(true);
    setActionError(null);

    try {
      const { data, error } = await supabase.rpc('set_my_profile_slot', {
        p_slot: slot,
        p_item: item ?? '',
      });
      if (error || !data) throw new Error('loadout_rejected');

      await refresh();
      setDialog(null);
      setNotice(t('profile.feedback.saved'));
    } catch {
      setActionError(t('profile.picker.failed'));
    } finally {
      acting.current = false;
      setBusy(false);
    }
  }

  async function changePhoto() {
    if (!supabase || !profile || acting.current) return;
    acting.current = true;
    setBusy(true);
    setPhotoError(null);
    setNotice(null);

    try {
      const selected = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        exif: false,
      });
      if (selected.canceled) return;
      const { path } = await uploadAvatar(supabase, profile.id, selected.assets[0]);
      const { error: updateError } = await updateProfile({ avatar_url: path });
      if (updateError) throw updateError;

      await refresh();
      setNotice(t('profile.feedback.photoSaved'));
    } catch {
      setPhotoError(t('profile.feedback.photoFailed'));
    } finally {
      acting.current = false;
      setBusy(false);
    }
  }

  function openSlot(slot: CosmeticSlot, openerId: string) {
    setActionError(null);
    setDialog({ view: { kind: 'slot', slot }, openerId });
  }

  function openAchievement(slot: AchievementSlot, openerId: string) {
    setActionError(null);
    setDialog({ view: { kind: 'achievement', slot }, openerId });
  }

  function openAll(openerId: string) {
    setActionError(null);
    setDialog({ view: { kind: 'hub' }, openerId });
  }

  function closeDialog() {
    if (dialogBusy) return;
    setDialog(null);
    setActionError(null);
  }

  function openStore() {
    setDialog(null);
    setActionError(null);
    router.push('/store');
  }

  const openPublic = () => {
    if (profile) router.push(`/u/${profile.id}`);
  };

  const hero = (
    <>
      {cardLoading && !card ? (
        <Card>
          <AppText variant="small" tone="dim" accessibilityLiveRegion="polite">
            {t('profile.public.loading')}
          </AppText>
        </Card>
      ) : cardError && !card ? (
        <Card style={styles.stack}>
          <InlineNotice tone="danger" body={t('profile.errors.card')} />
          <Button label={t('common.retry')} size="sm" onPress={() => void refresh()} />
        </Card>
      ) : card ? (
        <ProfileHero
          card={card}
          avatarUrl={avatarUrl}
          rewards={rewards}
          busy={busy}
          onChangePhoto={() => void changePhoto()}
        />
      ) : null}
    </>
  );

  const decorations = (
    <ProfileDecorationsCard
      items={items}
      loading={itemsLoading}
      error={itemsError}
      cosmetics={cosmetics}
      onOpenSlot={openSlot}
      onOpenAll={openAll}
      onRetry={() => void reload()}
      onOpenStore={openStore}
    />
  );

  const showcase = (
    <ProfileShowcase
      items={items}
      cosmetics={cosmetics}
      loading={itemsLoading}
      onOpenSlot={openAchievement}
    />
  );

  const privacy = (
    <ProfilePrivacyCard
      note={t('profile.publicNote')}
      viewLabel={t('profile.public.viewProfile')}
      onView={openPublic}
    />
  );

  return (
    <Screen>
      <PageHeader
        eyebrow={t('profile.eyebrow')}
        title={t('profile.title')}
        subtitle={t('profile.description')}
      />

      {notice ? <InlineNotice tone="success" body={notice} /> : null}
      {photoError ? <InlineNotice tone="danger" body={photoError} /> : null}

      <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
        <View style={styles.main}>
          {hero}
          {isDesktop ? showcase : decorations}
          {!isDesktop ? showcase : null}
          <WorkoutHistorySection />
          {!isDesktop ? (
            <StreakBonusCard>
              <ProfileShortcuts
                onOpenSkills={() => router.push('/game')}
                onOpenSettings={() => router.push('/settings')}
              />
            </StreakBonusCard>
          ) : null}
          {!isDesktop && rewards ? <RewardSummary data={rewards} /> : null}
          {!isDesktop ? privacy : null}
          {profile ? <ProfilePosts userId={profile.id} isSelf /> : null}
        </View>

        {isDesktop ? (
          <View style={styles.side}>
            {decorations}
            <StreakBonusCard />
            {rewards ? <RewardSummary data={rewards} /> : null}
            {privacy}
          </View>
        ) : null}
      </View>

      <ProfilePickerDialog
        visible={Boolean(dialog)}
        view={dialog?.view ?? { kind: 'hub' }}
        items={items ?? []}
        cosmetics={cosmetics}
        busy={dialogBusy}
        error={actionError}
        openerId={dialog?.openerId ?? null}
        onClose={closeDialog}
        onBack={() =>
          setDialog((current) =>
            current ? { view: { kind: 'hub' }, openerId: current.openerId } : current,
          )
        }
        onOpenSlot={(slot) =>
          setDialog((current) =>
            current ? { view: { kind: 'slot', slot }, openerId: current.openerId } : current,
          )
        }
        onSelect={(slot, item) => void change(slot, item)}
        onOpenStore={openStore}
      />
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
    width: 366,
    flexShrink: 0,
    gap: spacing.lg,
  },
  stack: {
    gap: spacing.sm,
  },
});
