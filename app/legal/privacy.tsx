import { useRouter } from 'expo-router';
import { Icon } from '@/shared/ui/Icon';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { LanguageToggle } from '@/shared/ui/LanguageToggle';
import { PageHeader } from '@/shared/ui/PageHeader';

export default function PrivacyScreen() {
  const { t } = useI18n();
  const router = useRouter();

  const sections = [
    { title: t('legal.privacy.dataTitle'), body: t('legal.privacy.dataBody') },
    { title: t('legal.privacy.purposeTitle'), body: t('legal.privacy.purposeBody') },
    { title: t('legal.privacy.sharingTitle'), body: t('legal.privacy.sharingBody') },
    { title: t('legal.privacy.storageTitle'), body: t('legal.privacy.storageBody') },
    { title: t('legal.privacy.rightsTitle'), body: t('legal.privacy.rightsBody') },
    { title: t('legal.privacy.contactTitle'), body: t('legal.privacy.contactBody') },
  ];

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          <View style={styles.topBar}>
            <Button
              label={t('legal.back')}
              variant="ghost"
              size="sm"
              icon={<Icon name="arrow-left" size={17} color={colors.textMuted} strokeWidth={2} />}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            />
            <LanguageToggle />
          </View>

          <PageHeader
            eyebrow={t('legal.privacy.eyebrow')}
            title={t('legal.privacy.title')}
            subtitle={t('legal.privacy.updated')}
          />

          <Card style={styles.card}>
            <AppText variant="body" style={styles.intro}>
              {t('legal.privacy.intro')}
            </AppText>
            <View style={styles.sections}>
              {sections.map((section) => (
                <View key={section.title} style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <Icon name="shield-check" size={16} color={colors.accent} strokeWidth={2} />
                    <AppText variant="smallStrong">{section.title}</AppText>
                  </View>
                  <AppText variant="small" style={styles.sectionBody}>
                    {section.body}
                  </AppText>
                </View>
              ))}
            </View>
          </Card>

          <InlineNotice tone="info" body={t('legal.privacy.note')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flexGrow: 1,
    padding: spacing.md,
  },
  inner: {
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
    gap: spacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  card: {
    gap: spacing.lg,
  },
  intro: {
    color: colors.textMuted,
    lineHeight: 24,
  },
  sections: {
    gap: spacing.lg,
  },
  section: {
    gap: 6,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionBody: {
    color: colors.textMuted,
    lineHeight: 22,
  },
});
