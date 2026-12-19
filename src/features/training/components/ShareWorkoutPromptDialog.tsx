import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { MAX_CAPTION_LENGTH } from '@/features/feed/lib/feed';
import type { PostVisibility } from '@/features/feed/types';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { prepareImage, validateImage, type LocalImage } from '@/shared/lib/image';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';

export type WorkoutShareInput = {
  caption: string;
  visibility: PostVisibility;
  photo: LocalImage | null;
};

/**
 * Pertanyaan setelah sesi selesai tersimpan: unggah sesi ke feed social?
 * Ringkasan latihan dihitung server dari sesi yang baru disimpan.
 */
export function ShareWorkoutPromptDialog({
  visible,
  saving,
  serverError,
  onSkip,
  onShare,
}: {
  visible: boolean;
  saving: boolean;
  serverError: string | null;
  onSkip: () => void;
  onShare: (input: WorkoutShareInput) => void;
}) {
  const { t } = useI18n();
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('friends');
  const [photo, setPhoto] = useState<LocalImage | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setCaption('');
    setVisibility('friends');
    setPhoto(null);
    setPhotoBusy(false);
    setPhotoError(null);
  }, [visible]);

  async function pickPhoto() {
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const selected = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        exif: false,
      });
      if (selected.canceled) return;

      const asset = selected.assets[0];
      const validation = validateImage(asset);
      if (!validation.ok) {
        setPhotoError(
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
      setPhotoError(t('social.feed.composer.photoError'));
    } finally {
      setPhotoBusy(false);
    }
  }

  const notice = serverError ?? photoError;

  return (
    <Dialog
      visible={visible}
      title={t('training.finishShare.title')}
      subtitle={t('training.finishShare.body')}
      onClose={onSkip}
      dismissible={!saving}
      footer={
        <>
          <Button
            label={t('training.finishShare.skip')}
            variant="ghost"
            onPress={onSkip}
            disabled={saving}
            testID="finish-share-skip"
          />
          <Button
            label={saving ? t('training.finishShare.sharing') : t('training.finishShare.share')}
            onPress={() => onShare({ caption: caption.trim(), visibility, photo })}
            loading={saving}
            disabled={saving || photoBusy}
            testID="finish-share-submit"
          />
        </>
      }
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.form}>
        {notice ? <InlineNotice tone="danger" body={notice} /> : null}
        <TextField
          label={t('training.finishShare.captionLabel')}
          placeholder={t('training.finishShare.captionPlaceholder')}
          value={caption}
          onChangeText={setCaption}
          multiline
          maxLength={MAX_CAPTION_LENGTH}
          hint={`${caption.length}/${MAX_CAPTION_LENGTH}`}
          testID="finish-share-caption"
        />
        <View style={styles.field}>
          <SegmentedControl
            label={t('training.finishShare.visibilityLabel')}
            fullWidth
            value={visibility}
            onChange={setVisibility}
            options={[
              { value: 'friends', label: t('social.feed.visibility.friends') },
              { value: 'private', label: t('social.feed.visibility.private') },
            ]}
            testID="finish-share-visibility"
          />
          <AppText variant="tiny">
            {t(
              visibility === 'private'
                ? 'training.finishShare.visibilityPrivateHint'
                : 'training.finishShare.visibilityFriendsHint',
            )}
          </AppText>
        </View>
        <View style={styles.field}>
          <AppText variant="smallStrong">{t('training.finishShare.photoLabel')}</AppText>
          {photo ? (
            <View style={styles.photoWrap}>
              <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
              <Pressable
                onPress={() => setPhoto(null)}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel={t('social.feed.composer.photoRemove')}
                testID="finish-share-photo-remove"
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
            disabled={photoBusy || saving}
            onPress={() => void pickPhoto()}
            testID="finish-share-photo-add"
          />
          <AppText variant="tiny">{t('social.feed.composer.photoHint')}</AppText>
        </View>
        <AppText variant="tiny" tone="dim">
          {t('training.finishShare.note')}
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
