import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AuthScaffold, authStyles } from '@/features/auth/components/AuthScaffold';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { authErrorKey } from '@/shared/lib/auth-errors';
import { isValidEmail } from '@/shared/lib/email';
import { supabase } from '@/shared/supabase/client';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';

export default function SignInScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const next: { email?: string; password?: string } = {};
    if (!isValidEmail(email)) next.email = t('auth.errors.invalidEmail');
    if (!password) next.password = t('auth.errors.required');
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    if (!supabase) {
      setFormError(t('errors.notConfigured'));
      return;
    }

    setBusy(true);
    setFormError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);

    if (error) {
      setFormError(t(authErrorKey(error)));
      return;
    }
    router.replace('/');
  }

  return (
    <AuthScaffold
      eyebrow={t('auth.signIn.eyebrow')}
      title={t('auth.signIn.title')}
      subtitle={t('auth.signIn.subtitle')}
      backTo="/welcome"
      footer={
        <Pressable
          onPress={() => router.replace('/sign-up')}
          accessibilityRole="link"
          style={authStyles.link}
        >
          <AppText variant="small" align="center">
            {t('auth.signIn.noAccount')}{' '}
            <AppText variant="smallStrong" tone="primary">
              {t('auth.signIn.toSignUp')}
            </AppText>
          </AppText>
        </Pressable>
      }
    >
      <View style={authStyles.form}>
        {formError ? <InlineNotice tone="danger" body={formError} /> : null}

        <TextField
          label={t('auth.signIn.email')}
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
          label={t('auth.signIn.password')}
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          secureTextEntry
          error={errors.password}
          onSubmitEditing={submit}
          returnKeyType="go"
        />

        <View style={authStyles.rowBetween}>
          <Pressable
            onPress={() => router.push('/forgot-password')}
            accessibilityRole="link"
            style={authStyles.link}
          >
            <AppText variant="smallStrong" tone="primarySoft">
              {t('auth.signIn.forgot')}
            </AppText>
          </Pressable>
        </View>

        <Button
          label={busy ? t('common.loading') : t('auth.signIn.submit')}
          onPress={submit}
          loading={busy}
          disabled={busy}
          fullWidth
        />
      </View>
    </AuthScaffold>
  );
}
