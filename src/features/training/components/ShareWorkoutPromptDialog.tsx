import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MAX_CAPTION_LENGTH } from '@/features/feed/lib/feed';
import type { PostVisibility } from '@/features/feed/types';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';

export type WorkoutShareInput = {
  caption: string;
  visibility: PostVisibility;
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

  useEffect(() => {
    if (!visible) return;
    setCaption('');
    setVisibility('friends');
  }, [visible]);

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
            label={
              saving ? t('training.finishShare.sharing') : t('training.finishShare.share')
            }
            onPress={() => onShare({ caption: caption.trim(), visibility })}
            loading={saving}
            disabled={saving}
            testID="finish-share-submit"
          />
        </>
      }
    >
      <View style={styles.form}>
        {serverError ? <InlineNotice tone="danger" body={serverError} /> : null}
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
        <AppText variant="tiny" tone="dim">
          {t('training.finishShare.note')}
        </AppText>
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.md,
  },
  field: {
    gap: spacing.xs,
  },
});
