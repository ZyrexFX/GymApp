import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthScaffold, authStyles } from '@/features/auth/components/AuthScaffold';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { authErrorKey } from '@/shared/lib/auth-errors';
import { deviceTimeZone } from '@/shared/lib/date';
import { isValidEmail } from '@/shared/lib/email';
import { authRedirectTo } from '@/shared/lib/redirect';
import { isValidUsername, normalizeUsername } from '@/shared/lib/username';
import { supabase } from '@/shared/supabase/client';
import { colors, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';

type UsernameState = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

export default function SignUpScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [usernameState, setUsernameState] = useState<UsernameState>('idle');
  const [errors, setErrors] = useState<{ username?: string; email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const normalized = normalizeUsername(username);

  useEffect(() => {
    if (!username) {
      setUsernameState('idle');
      return;
    }
    if (!isValidUsername(normalized)) {
      setUsernameState('invalid');
      return;
    }
    if (!supabase) {
      setUsernameState('idle');
      return;
    }

    setUsernameState('checking');
    const client = supabase;
    let active = true;
    const timer = setTimeout(async () => {
      const { data, error } = await client.rpc('is_username_available', {
        candidate: normalized,
      });
      if (!active) return;
      if (error) {
        setUsernameState('idle');
        return;
      }
      setUsernameState(data ? 'available' : 'taken');
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [normalized, username]);

  async function submit() {
    const next: { username?: string; email?: string; password?: string } = {};
    if (!isValidUsername(normalized)) next.username = t('auth.errors.usernameInvalid');
    else if (usernameState === 'taken') next.username = t('auth.signUp.usernameTaken');
    if (!isValidEmail(email)) next.email = t('auth.errors.invalidEmail');
    if (password.length < 8) next.password = t('auth.errors.passwordShort');
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    if (!supabase) {
      setFormError(t('errors.notConfigured'));
      return;
    }

    setBusy(true);
    setFormError(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          username: normalized,
          locale,
          timezone: deviceTimeZone(),
        },
        emailRedirectTo: authRedirectTo('/sign-in'),
      },
    });
    setBusy(false);

    if (error) {
      setFormError(t(authErrorKey(error)));
      return;
    }

    if (!data.session) {
      setSentTo(email.trim());
      return;
    }

    router.replace('/onboarding');
  }

  if (sentTo) {
    return (
      <AuthScaffold
        eyebrow={t('auth.signUp.eyebrow')}
        title={t('auth.signUp.checkEmailTitle')}
        subtitle={t('auth.signUp.checkEmailBody', { email: sentTo })}
        backTo="/sign-in"
      >
        <Button
          label={t('auth.signUp.backToSignIn')}
          onPress={() => router.replace('/sign-in')}
          fullWidth
        />
      </AuthScaffold>
    );
  }

  const usernameHint =
    usernameState === 'checking'
      ? t('auth.signUp.usernameChecking')
      : usernameState === 'taken'
        ? t('auth.signUp.usernameTaken')
        : usernameState === 'available'
          ? t('auth.signUp.usernameAvailable')
          : t('auth.signUp.usernameHelper');

  return (
    <AuthScaffold
      eyebrow={t('auth.signUp.eyebrow')}
      title={t('auth.signUp.title')}
      subtitle={t('auth.signUp.subtitle')}
      backTo="/welcome"
      footer={
        <Pressable
          onPress={() => router.replace('/sign-in')}
          accessibilityRole="link"
          style={authStyles.link}
        >
          <AppText variant="small" align="center">
            {t('auth.signUp.haveAccount')}{' '}
            <AppText variant="smallStrong" tone="primary">
              {t('auth.signUp.toSignIn')}
            </AppText>
          </AppText>
        </Pressable>
      }
    >
      <View style={authStyles.form}>
        {formError ? <InlineNotice tone="danger" body={formError} /> : null}

        <TextField
          label={t('auth.signUp.username')}
          value={username}
          onChangeText={setUsername}
          placeholder="athlete_01"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          maxLength={20}
          error={errors.username}
          hint={usernameHint}
          icon={<AppText variant="smallStrong" tone="dim">@</AppText>}
        />

        <TextField
          label={t('auth.signUp.email')}
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          inputMode="email"
          error={errors.email}
        />

        <TextField
          label={t('auth.signUp.password')}
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          autoCapitalize="none"
          autoComplete="password-new"
          textContentType="newPassword"
          secureTextEntry
          error={errors.password}
          hint={t('auth.signUp.passwordHelper')}
          onSubmitEditing={submit}
          returnKeyType="go"
        />

        <Button
          label={busy ? t('common.loading') : t('auth.signUp.submit')}
          onPress={submit}
          loading={busy}
          disabled={busy || usernameState === 'checking' || usernameState === 'taken'}
          fullWidth
        />

        <View style={styles.legalRow}>
          <AppText variant="tiny" align="center">
            {t('auth.signUp.legalPrefix')}{' '}
            <Pressable onPress={() => router.push('/legal/terms')} accessibilityRole="link">
              <AppText variant="tiny" tone="primarySoft" style={styles.legalLink}>
                {t('auth.signUp.terms')}
              </AppText>
            </Pressable>{' '}
            {t('auth.signUp.legalAnd')}{' '}
            <Pressable onPress={() => router.push('/legal/privacy')} accessibilityRole="link">
              <AppText variant="tiny" tone="primarySoft" style={styles.legalLink}>
                {t('auth.signUp.privacy')}
              </AppText>
            </Pressable>
          </AppText>
        </View>
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  legalRow: {
    marginTop: -spacing.xs,
  },
  legalLink: {
    textDecorationLine: 'underline',
    color: colors.primarySoft,
  },
});
