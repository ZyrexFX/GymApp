import '@/global.css';

import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/shared/auth/AuthProvider';
import { I18nProvider, useI18n } from '@/shared/i18n/I18nProvider';
import { ReduceMotionProvider } from '@/shared/motion/ReduceMotionProvider';
import { PwaNotices } from '@/shared/pwa/PwaNotices';
import { PwaProvider } from '@/shared/pwa/PwaProvider';
import { colors, spacing } from '@/shared/theme/tokens';
import { Button } from '@/shared/ui/Button';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { LoadingScreen } from '@/shared/ui/LoadingScreen';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // The splash screen can already be hidden on web or fast reloads.
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  return (
    <SafeAreaProvider>
      <I18nProvider>
        <ReduceMotionProvider>
          <PwaProvider>
            <AuthProvider>
              <StatusBar style="light" />
              <RootNavigator fontsReady={fontsLoaded || Boolean(fontError)} />
            </AuthProvider>
          </PwaProvider>
        </ReduceMotionProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { ready } = useI18n();
  const hidden = useRef(false);

  useEffect(() => {
    if (fontsReady && ready && !hidden.current) {
      hidden.current = true;
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsReady, ready]);

  if (!fontsReady || !ready) return null;

  return (
    <AuthGate>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      />
    </AuthGate>
  );
}

function AuthGate({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { session, profile, loading, profileError, refreshProfile, signOut } = useAuth();
  const segments = useSegments() as unknown as string[];
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  const group = String(segments[0] ?? '');
  const sub = String(segments[1] ?? '');
  const inAuth = group === '(auth)';
  const inOnboarding = group === 'onboarding';
  const inLegal = group === 'legal';
  const isReset = inAuth && sub === 'reset-password';
  const onboarded = Boolean(profile?.onboarded_at);
  const userId = session?.user.id ?? null;

  useEffect(() => {
    if (loading) return;

    let target: string | null = null;

    if (!userId) {
      if (!inAuth && !inLegal) target = '/welcome';
    } else if (!onboarded) {
      if (!inOnboarding && !inLegal && !isReset) target = '/onboarding';
    } else if ((inAuth && !isReset) || inOnboarding) {
      target = '/';
    }

    if (target) {
      setChecked(false);
      router.replace(target);
    } else {
      setChecked(true);
    }
  }, [loading, userId, onboarded, inAuth, inOnboarding, inLegal, isReset, group, sub, router]);

  if (loading) return <LoadingScreen />;

  if (userId && profileError) {
    return (
      <View style={styles.errorScreen}>
        <InlineNotice tone="danger" title={t('errors.generic')} body={profileError} />
        <Button label={t('common.retry')} onPress={() => void refreshProfile()} />
        <Button label={t('common.logout')} variant="ghost" onPress={() => void signOut()} />
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      {children}
      <PwaNotices />
      {!checked ? (
        <View style={StyleSheet.absoluteFill}>
          <LoadingScreen />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  errorScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.bg,
  },
});
