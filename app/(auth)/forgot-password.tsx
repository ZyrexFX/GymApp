import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthScaffold, authStyles } from '@/features/auth/components/AuthScaffold';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { authErrorKey } from '@/shared/lib/auth-errors';
import { isValidEmail } from '@/shared/lib/email';
import { authRedirectTo } from '@/shared/lib/redirect';
import { supabase } from '@/shared/supabase/client';
import { spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';

export default function ForgotPasswordScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (!isValidEmail(email)) {
      setError(t('auth.errors.invalidEmail'));
      return;
    }
    if (!supabase) {
      setError(t('errors.notConfigured'));
      return;
    }

    setBusy(true);
    setError(null);
    const { error: requestError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: authRedirectTo('/reset-password'),
    });
    setBusy(false);

    if (requestError) {
      setError(t(authErrorKey(requestError)));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <AuthScaffold
        eyebrow={t('auth.forgot.eyebrow')}
        title={t('auth.forgot.sentTitle')}
        subtitle={t('auth.forgot.sentBody')}
        backTo="/sign-in"
      >
        <Button
          label={t('auth.forgot.back')}
          onPress={() => router.replace('/sign-in')}
          fullWidth
        />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      eyebrow={t('auth.forgot.eyebrow')}
      title={t('auth.forgot.title')}
      subtitle={t('auth.forgot.subtitle')}
      backTo="/sign-in"
    >
      <View style={authStyles.form}>
        {error ? <InlineNotice tone="danger" body={error} /> : null}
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
          onSubmitEditing={submit}
          returnKeyType="go"
        />
        <Button
          label={busy ? t('common.loading') : t('auth.forgot.submit')}
          onPress={submit}
          loading={busy}
          disabled={busy}
          fullWidth
        />
        <AppText variant="tiny" align="center" style={styles.note}>
          {t('auth.forgot.subtitle')}
        </AppText>
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  note: {
    marginTop: spacing.xs,
  },
});
