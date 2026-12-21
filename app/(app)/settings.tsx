import Constants from 'expo-constants';
import { Icon } from '@/shared/ui/Icon';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSettingsCard } from '@/features/settings/components/AppSettingsCard';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatDate } from '@/shared/i18n/format';
import { supabase } from '@/shared/supabase/client';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { InfoRow } from '@/shared/ui/InfoRow';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen, useResponsive } from '@/shared/ui/Screen';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';
import type { Locale } from '@/shared/i18n/types';

export default function SettingsScreen() {
  const { t, locale, setLocale } = useI18n();
  const { session, profile, updateProfile, signOut } = useAuth();
  const router = useRouter();
  const { isDesktop } = useResponsive();

  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  function changeLanguage(next: Locale) {
    setLocale(next);
    void updateProfile({ locale: next });
  }

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError(null);
    const { error } = await signOut();
    setSigningOut(false);
    if (error) {
      setSignOutError(t('auth.session.signOutError'));
      return;
    }
    router.replace('/welcome');
  }

  async function handleDelete() {
    if (confirmText.trim().toLowerCase() !== (profile?.username ?? '')) {
      setDeleteError(t('settings.privacy.deleteMismatch'));
      return;
    }
    if (!supabase) {
      setDeleteError(t('errors.notConfigured'));
      return;
    }

    setDeleting(true);
    setDeleteError(null);
    const { error } = await supabase.rpc('delete_my_account');
    setDeleting(false);

    if (error) {
      setDeleteError(t('settings.privacy.deleteError'));
      return;
    }

    await supabase.auth.signOut();
    setDeleteOpen(false);
    router.replace('/welcome');
  }

  const goalLabel = profile?.goal
    ? t(`onboarding.goals.${profile.goal}`)
    : t('settings.body.notSet');
  const activityLabel = profile?.activity_level
    ? t(`onboarding.activity.${profile.activity_level}`)
    : t('settings.body.notSet');

  return (
    <Screen>
      <PageHeader
        eyebrow={t('settings.eyebrow')}
        title={t('settings.title')}
        subtitle={t('settings.description')}
      />

      <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
        <View style={styles.main}>
          <Card style={styles.card}>
            <View style={styles.cardHead}>
              <AppText variant="h3">{t('settings.language.title')}</AppText>
              <AppText variant="tiny">{t('settings.language.body')}</AppText>
            </View>
            <SegmentedControl
              label={t('settings.language.title')}
              value={locale}
              onChange={changeLanguage}
              options={[
                { value: 'id', label: t('language.id') },
                { value: 'en', label: t('language.en') },
              ]}
              fullWidth
            />
          </Card>

          <AppSettingsCard />

          <Card style={styles.card}>
            <View style={styles.cardHead}>
              <AppText variant="h3">{t('settings.body.title')}</AppText>
              <AppText variant="tiny">{t('settings.body.editNote')}</AppText>
            </View>
            <View>
              <InfoRow
                label={t('settings.body.height')}
                value={profile?.height_cm ? `${profile.height_cm} cm` : t('settings.body.notSet')}
              />
              <InfoRow
                label={t('settings.body.birthDate')}
                value={
                  profile?.birth_date
                    ? formatDate(profile.birth_date, locale)
                    : t('settings.body.notSet')
                }
              />
              <InfoRow label={t('settings.body.goal')} value={goalLabel} />
              <InfoRow label={t('settings.body.activity')} value={activityLabel} />
              <InfoRow
                label={t('settings.body.timezone')}
                value={profile?.timezone ?? t('settings.body.notSet')}
                last
              />
            </View>
          </Card>

          <Card style={styles.card}>
            <View style={styles.cardHead}>
              <View style={styles.cardTitleRow}>
                <Icon name="shield-check" size={18} color={colors.accent} strokeWidth={2} />
                <AppText variant="h3">{t('settings.privacy.title')}</AppText>
              </View>
              <AppText variant="tiny">{t('settings.privacy.body')}</AppText>
            </View>

            <View style={styles.stack}>
              <Button
                label={t('settings.privacy.export')}
                variant="secondary"
                size="sm"
                icon={<Icon name="download" size={16} color={colors.textMuted} strokeWidth={2} />}
                disabled
              />
              <AppText variant="tiny">{t('settings.privacy.exportSoon')}</AppText>
            </View>

            <View style={styles.divider} />

            <View style={styles.stack}>
              <AppText variant="smallStrong">{t('settings.privacy.delete')}</AppText>
              <AppText variant="tiny">{t('settings.privacy.deleteBody')}</AppText>
              <View style={styles.deleteButton}>
                <Button
                  label={t('settings.privacy.delete')}
                  variant="danger"
                  size="sm"
                  icon={<Icon name="trash" size={16} color={colors.bgDeep} strokeWidth={2} />}
                  onPress={() => {
                    setConfirmText('');
                    setDeleteError(null);
                    setDeleteOpen(true);
                  }}
                />
              </View>
            </View>
          </Card>

          <Card style={styles.card}>
            <View style={styles.cardTitleRow}>
              <AppText variant="h3">{t('settings.about.title')}</AppText>
            </View>
            <View>
              <InfoRow
                label={t('settings.about.title')}
                value={t('settings.about.version', {
                  version: Constants.expoConfig?.version ?? '0.1.0',
                })}
              />
              <InfoRow label={t('settings.about.license')} value="PolyForm 1.0.0" last />
            </View>
            <View style={styles.linkRow}>
              <Pressable
                onPress={() => router.push('/legal/privacy')}
                accessibilityRole="link"
                style={styles.link}
              >
                <AppText variant="smallStrong" tone="primarySoft">
                  {t('settings.about.privacy')}
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => router.push('/legal/terms')}
                accessibilityRole="link"
                style={styles.link}
              >
                <AppText variant="smallStrong" tone="primarySoft">
                  {t('settings.about.terms')}
                </AppText>
              </Pressable>
            </View>
            <AppText variant="tiny">{t('settings.about.credits')}</AppText>
            <AppText variant="tiny">{t('settings.about.notMedical')}</AppText>
          </Card>
        </View>

        <View style={[styles.side, isDesktop && styles.sideDesktop]}>
          <Card style={styles.card}>
            <AppText variant="h3">{t('settings.account.title')}</AppText>
            <View>
              <InfoRow label={t('settings.account.email')} value={session?.user.email ?? '—'} />
              <InfoRow
                label={t('settings.account.username')}
                value={profile?.username ? `@${profile.username}` : '—'}
              />
              <InfoRow
                label={t('settings.account.joined')}
                value={
                  profile?.created_at
                    ? formatDate(profile.created_at, locale)
                    : t('settings.body.notSet')
                }
                last
              />
            </View>

            {signOutError ? <InlineNotice tone="danger" body={signOutError} /> : null}
            <Button
              label={signingOut ? t('common.loading') : t('settings.signOut')}
              variant="secondary"
              icon={<Icon name="logout" size={17} color={colors.textMuted} strokeWidth={2} />}
              onPress={handleSignOut}
              loading={signingOut}
              disabled={signingOut}
              fullWidth
            />
          </Card>
        </View>
      </View>

      <Dialog
        visible={deleteOpen}
        title={t('settings.privacy.deleteTitle')}
        subtitle={t('settings.privacy.deleteConfirmBody', {
          username: profile?.username ?? '',
        })}
        onClose={() => setDeleteOpen(false)}
        dismissible={!deleting}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => setDeleteOpen(false)}
              disabled={deleting}
            />
            <Button
              label={
                deleting ? t('settings.privacy.deleting') : t('settings.privacy.deleteConfirm')
              }
              variant="danger"
              onPress={handleDelete}
              loading={deleting}
              disabled={deleting}
            />
          </>
        }
      >
        <View style={styles.stack}>
          {deleteError ? <InlineNotice tone="danger" body={deleteError} /> : null}
          <TextField
            label={t('settings.privacy.deleteInput')}
            value={confirmText}
            onChangeText={setConfirmText}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={profile?.username ?? ''}
            onSubmitEditing={handleDelete}
            returnKeyType="done"
          />
        </View>
      </Dialog>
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
    width: 340,
    flexShrink: 0,
  },
  card: {
    gap: spacing.md,
  },
  cardHead: {
    gap: 4,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stack: {
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  deleteButton: {
    marginTop: spacing.xs,
  },
  linkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  link: {
    minHeight: 36,
    justifyContent: 'center',
  },
});
