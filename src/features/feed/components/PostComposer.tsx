import * as ImagePicker from 'expo-image-picker';
import { Icon } from '@/shared/ui/Icon';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { listWorkouts } from '@/features/training/lib/workoutApi';
import type { SavedWorkout } from '@/features/training/types';
import { useAuth } from '@/shared/auth/AuthProvider';
import { formatDate } from '@/shared/i18n/format';
import { useI18n } from '@/shared/i18n/I18nProvider';
import {
  prepareImage,
  removePostPhoto,
  uploadPreparedPostPhoto,
  validateImage,
  type LocalImage,
} from '@/shared/lib/image';
import { supabase } from '@/shared/supabase/client';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { ChoiceGroup } from '@/shared/ui/ChoiceGroup';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';
import { createPost, isContentBlocked } from '../lib/feedApi';
import { isPostContentPresent, MAX_CAPTION_LENGTH } from '../lib/feed';
import type { PostVisibility } from '../types';

const NO_SESSION = 'none';

export function PostComposer({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t, locale } = useI18n();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('friends');
  const [photo, setPhoto] = useState<LocalImage | null>(null);
  const [workouts, setWorkouts] = useState<SavedWorkout[]>([]);
  const [sessionId, setSessionId] = useState(NO_SESSION);
  const [loadingWorkouts, setLoadingWorkouts] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let active = true;

    setCaption('');
    setVisibility('friends');
    setPhoto(null);
    setSessionId(NO_SESSION);
    setError(null);
    setLoadingWorkouts(true);

    void listWorkouts(20).then((result) => {
      if (!active) return;
      setLoadingWorkouts(false);
      setWorkouts(result.workouts.filter((workout) => workout.sets.some((set) => set.completed)));
    });

    return () => {
      active = false;
    };
  }, [visible]);

  async function pickPhoto() {
    setPhotoBusy(true);
    setError(null);
    try {
      const selected = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        exif: false,
      });
      if (selected.canceled) return;

      const asset = selected.assets[0];
      const validation = validateImage(asset);
      if (!validation.ok) {
        setError(
          t(
            validation.reason === 'size'
              ? 'social.feed.composer.photoTooLarge'
              : 'social.feed.composer.photoType',
          ),
        );
        return;
      }

      const prepared = await prepareImage(asset);
      setPhoto(prepared);
    } catch {
      setError(t('social.feed.composer.photoError'));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function submit() {
    if (!supabase || !userId || submitting) return;

    const hasSummary = sessionId !== NO_SESSION;
    if (
      !isPostContentPresent({
        caption,
        photoPath: photo ? 'pending' : null,
        hasSummary,
      })
    ) {
      setError(t('social.feed.composer.empty'));
      return;
    }

    setSubmitting(true);
    setError(null);

    let photoPath: string | null = null;
    if (photo) {
      try {
        photoPath = await uploadPreparedPostPhoto(supabase, userId, photo);
      } catch {
        setSubmitting(false);
        setError(t('social.feed.composer.photoUploadError'));
        return;
      }
    }

    const result = await createPost({
      caption,
      visibility,
      photoPath,
      workoutSessionId: sessionId === NO_SESSION ? null : sessionId,
    });

    if (result.error) {
      if (photoPath) {
        await removePostPhoto(supabase, photoPath).catch(() => undefined);
      }
      setSubmitting(false);
      setError(
        isContentBlocked(result.error)
          ? t('social.feed.contentBlocked')
          : t('social.feed.composer.error'),
      );
      return;
    }

    setSubmitting(false);
    onCreated();
  }

  const sessionOptions = [
    { value: NO_SESSION, label: t('social.feed.composer.sessionNone') },
    ...workouts.map((workout) => ({
      value: workout.id,
      label: workout.name.trim() || t('social.feed.composer.untitledSession'),
      description: `${formatDate(workout.performedAt, locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })} · ${t('social.feed.summary.sets', {
        count: workout.sets.filter((set) => set.completed).length,
      })}`,
    })),
  ];

  return (
    <Dialog
      visible={visible}
      title={t('social.feed.composer.title')}
      subtitle={t('social.feed.composer.subtitle')}
      onClose={onClose}
      dismissible={!submitting}
      footer={
        <>
          <Button
            label={t('common.cancel')}
            variant="ghost"
            onPress={onClose}
            disabled={submitting}
          />
          <Button
            label={
              submitting
                ? t('social.feed.composer.submitting')
                : t('social.feed.composer.submit')
            }
            onPress={() => void submit()}
            loading={submitting}
            disabled={submitting || photoBusy}
            testID="feed-composer-submit"
          />
        </>
      }
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.form}>
        <TextField
          label={t('social.feed.composer.captionLabel')}
          placeholder={t('social.feed.composer.captionPlaceholder')}
          value={caption}
          onChangeText={setCaption}
          multiline
          maxLength={MAX_CAPTION_LENGTH}
          hint={`${caption.length}/${MAX_CAPTION_LENGTH}`}
          testID="feed-caption-input"
        />

        <View style={styles.field}>
          <SegmentedControl
            label={t('social.feed.composer.visibilityLabel')}
            fullWidth
            value={visibility}
            onChange={setVisibility}
            options={[
              { value: 'friends', label: t('social.feed.visibility.friends') },
              { value: 'private', label: t('social.feed.visibility.private') },
            ]}
          />
          <AppText variant="tiny">
            {t(
              visibility === 'private'
                ? 'social.feed.composer.visibilityPrivateHint'
                : 'social.feed.composer.visibilityFriendsHint',
            )}
          </AppText>
        </View>

        {photo ? (
          <View style={styles.photoWrap}>
            <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
            <Pressable
              onPress={() => setPhoto(null)}
              accessibilityRole="button"
              accessibilityLabel={t('social.feed.composer.photoRemove')}
              style={styles.photoRemove}
            >
              <Icon name="close" size={16} color={colors.text} strokeWidth={2} />
            </Pressable>
          </View>
        ) : null}

        <Button
          label={
            photo ? t('social.feed.composer.photoChange') : t('social.feed.composer.photoAdd')
          }
          variant="secondary"
          size="sm"
          icon={<Icon name="image-plus" size={17} color={colors.text} strokeWidth={2} />}
          loading={photoBusy}
          disabled={photoBusy || submitting}
          onPress={() => void pickPhoto()}
          testID="feed-photo-add"
        />
        <AppText variant="tiny">{t('social.feed.composer.photoHint')}</AppText>

        <View style={styles.field}>
          <AppText variant="smallStrong">{t('social.feed.composer.sessionLabel')}</AppText>
          <ScrollView style={styles.sessionScroll} nestedScrollEnabled>
            {loadingWorkouts ? (
              <AppText variant="tiny">{t('social.feed.composer.loadingSessions')}</AppText>
            ) : workouts.length === 0 ? (
              <AppText variant="tiny">{t('social.feed.composer.noSessions')}</AppText>
            ) : (
              <ChoiceGroup
                options={sessionOptions}
                value={sessionId}
                onChange={setSessionId}
              />
            )}
          </ScrollView>
          <AppText variant="tiny">{t('social.feed.composer.sessionHint')}</AppText>
        </View>

        {error ? <InlineNotice tone="danger" body={error} /> : null}

        <AppText variant="tiny" tone="dim">
          {t('social.feed.composer.noExpNote')}
        </AppText>
      </ScrollView>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  scroll: {
    maxHeight: 460,
  },
  form: {
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  field: {
    gap: spacing.xs,
  },
  sessionScroll: {
    maxHeight: 220,
  },
  photoWrap: {
    position: 'relative',
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  photoRemove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.overlay,
  },
});
