import { useRouter } from 'expo-router';
import { Icon } from '@/shared/ui/Icon';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { LanguageToggle } from '@/shared/ui/LanguageToggle';
import { PageHeader } from '@/shared/ui/PageHeader';

export default function TermsScreen() {
  const { t, tList } = useI18n();
  const router = useRouter();
  const keys = tList('legal.terms.order');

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
            title={t('settings.about.terms')}
            subtitle={t('legal.privacy.updated')}
          />

          <Card style={styles.card}>
            <View style={styles.sections}>
              {keys.map((key, index) => (
                <View key={key} style={styles.section}>
                  <View style={styles.index}>
                    <AppText variant="tiny" style={styles.indexText}>
                      {String(index + 1).padStart(2, '0')}
                    </AppText>
                  </View>
                  <View style={styles.text}>
                    <AppText variant="smallStrong">{t(`legal.terms.${key}.title`)}</AppText>
                    <AppText variant="small" style={styles.body}>
                      {t(`legal.terms.${key}.body`)}
                    </AppText>
                  </View>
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
  sections: {
    gap: spacing.lg,
  },
  section: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  index: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceSunken,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    color: colors.primary,
    fontFamily: fonts.displayBold,
    fontSize: 14,
  },
  text: {
    flex: 1,
    gap: 4,
  },
  body: {
    color: colors.textMuted,
    lineHeight: 22,
  },
});
