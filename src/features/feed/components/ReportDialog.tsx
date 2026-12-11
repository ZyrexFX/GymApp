import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { spacing } from '@/shared/theme/tokens';
import { Button } from '@/shared/ui/Button';
import { ChoiceGroup } from '@/shared/ui/ChoiceGroup';
import { Dialog } from '@/shared/ui/Dialog';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';
import {
  MAX_REPORT_DETAILS_LENGTH,
  reportReasonKey,
} from '../lib/feed';
import { isContentBlocked, reportContent } from '../lib/feedApi';
import {
  REPORT_REASONS,
  type ReportReason,
  type ReportTargetType,
} from '../types';

export function ReportDialog({
  visible,
  target,
  onClose,
  onReported,
}: {
  visible: boolean;
  target: { type: ReportTargetType; id: string } | null;
  onClose: () => void;
  onReported: () => void;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setReason('spam');
    setDetails('');
    setError(null);
  }, [visible]);

  async function submit() {
    if (!target || submitting) return;
    setSubmitting(true);
    setError(null);

    const result = await reportContent(target.type, target.id, reason, details);
    setSubmitting(false);
    if (result.error) {
      setError(
        isContentBlocked(result.error)
          ? t('social.feed.contentBlocked')
          : t('social.feed.report.error'),
      );
      return;
    }

    setDetails('');
    setReason('spam');
    onReported();
  }

  return (
    <Dialog
      visible={visible}
      title={t('social.feed.report.title')}
      subtitle={t('social.feed.report.subtitle')}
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
              submitting ? t('social.feed.report.submitting') : t('social.feed.report.submit')
            }
            variant="danger"
            loading={submitting}
            disabled={submitting}
            onPress={() => void submit()}
            testID="feed-report-submit"
          />
        </>
      }
    >
      <View style={styles.body}>
        <ChoiceGroup
          label={t('social.feed.report.reasonLabel')}
          options={REPORT_REASONS.map((item) => ({
            value: item,
            label: t(reportReasonKey(item)),
          }))}
          value={reason}
          onChange={(value) => setReason(value as ReportReason)}
        />
        <TextField
          label={t('social.feed.report.detailsLabel')}
          placeholder={t('social.feed.report.detailsPlaceholder')}
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={MAX_REPORT_DETAILS_LENGTH}
          hint={`${details.length}/${MAX_REPORT_DETAILS_LENGTH}`}
          testID="feed-report-details"
        />
        {error ? <InlineNotice tone="danger" body={error} /> : null}
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.md,
  },
});
