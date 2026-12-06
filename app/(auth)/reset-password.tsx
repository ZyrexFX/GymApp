import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthScaffold, authStyles } from '@/features/auth/components/AuthScaffold';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { supabase } from '@/shared/supabase/client';
import { spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { TextField } from '@/shared/ui/TextField';

type Status = 'checking' | 'ready' | 'invalid' | 'done';

export default function ResetPasswordScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const [status, setStatus] = useState<Status>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setStatus('invalid');
      return;
    }

    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setStatus((current) => (current === 'checking' && data.session ? 'ready' : current === 'checking' ? 'invalid' : current));
    });

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (session && (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN')) {
        setStatus((current) => (current === 'checking' ? 'ready' : current));
      }
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  async function submit() {
    if (password.length < 8) {
      setError(t('auth.errors.passwordShort'));
      return;
    }
    if (password !== confirm) {
      setError(t('auth.reset.mismatch'));
      return;
    }
    if (!supabase) {
      setError(t('errors.notConfigured'));
      return;
    }

    setBusy(true);
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);

    if (updateError) {
      setError(t('auth.errors.weakPassword'));
      return;
    }

    await supabase.auth.signOut();
    setStatus('done');
  }

  if (status === 'checking') {
    return (
      <AuthScaffold
        eyebrow={t('auth.reset.eyebrow')}
        title={t('auth.reset.title')}
        subtitle={t('common.loading')}
        backTo="/sign-in"
      >
        <View />
      </AuthScaffold>
    );
  }

  if (status === 'invalid') {
    return (
      <AuthScaffold
        eyebrow={t('auth.reset.eyebrow')}
        title={t('auth.reset.title')}
        subtitle={t('auth.reset.invalid')}
        backTo="/sign-in"
      >
        <Button
          label={t('auth.forgot.submit')}
          onPress={() => router.replace('/forgot-password')}
          fullWidth
        />
      </AuthScaffold>
    );
  }

  if (status === 'done') {
    return (
      <AuthScaffold
        eyebrow={t('auth.reset.eyebrow')}
        title={t('auth.reset.title')}
        subtitle={t('auth.reset.success')}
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
      eyebrow={t('auth.reset.eyebrow')}
      title={t('auth.reset.title')}
      subtitle={t('auth.reset.subtitle')}
      backTo="/sign-in"
    >
      <View style={authStyles.form}>
        {error ? <InlineNotice tone="danger" body={error} /> : null}
        <TextField
          label={t('auth.reset.password')}
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoComplete="password-new"
          textContentType="newPassword"
          secureTextEntry
          hint={t('auth.signUp.passwordHelper')}
        />
        <TextField
          label={t('auth.reset.confirm')}
          value={confirm}
          onChangeText={setConfirm}
          autoCapitalize="none"
          autoComplete="password-new"
          textContentType="newPassword"
          secureTextEntry
          onSubmitEditing={submit}
          returnKeyType="go"
        />
        <Button
          label={busy ? t('common.saving') : t('auth.reset.submit')}
          onPress={submit}
          loading={busy}
          disabled={busy}
          fullWidth
        />
        <AppText variant="tiny" align="center" style={styles.note}>
          {t('auth.reset.subtitle')}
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
