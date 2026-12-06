import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { supabase } from '@/shared/supabase/client';
import type { ProfileRow, ProfileUpdate } from '@/shared/supabase/database.types';

type AuthContextValue = {
  session: Session | null;
  profile: ProfileRow | null;
  loading: boolean;
  profileError: string | null;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: ProfileUpdate) => Promise<{ error: Error | null }>;
  signOut: () => Promise<{ error: Error | null }>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { locale, setLocale } = useI18n();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [profileLoadedFor, setProfileLoadedFor] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase) {
      setProfileLoadedFor(userId);
      return;
    }

    const request = ++requestRef.current;

    try {
      let { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      // Jaring pengaman: trigger auth seharusnya sudah membuat profil.
      if (!data && !error) {
        const ensured = await supabase.rpc('ensure_my_profile');
        if (ensured.error) {
          error = ensured.error;
        } else {
          const retry = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .maybeSingle();
          data = retry.data;
          error = retry.error;
        }
      }

      if (request !== requestRef.current) return;

      if (error) {
        setProfile(null);
        setProfileError(error.message);
      } else {
        setProfile(data);
        setProfileError(null);
      }
    } catch (error) {
      if (request !== requestRef.current) return;
      setProfile(null);
      setProfileError(error instanceof Error ? error.message : 'profile_fetch_failed');
    } finally {
      if (request === requestRef.current) setProfileLoadedFor(userId);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setInitializing(false);
      return;
    }

    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setInitializing(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setInitializing(false);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user.id ?? null;

  useEffect(() => {
    if (!userId) {
      requestRef.current += 1;
      setProfile(null);
      setProfileLoadedFor(null);
      setProfileError(null);
      return;
    }
    void loadProfile(userId);
  }, [userId, loadProfile]);

  // profiles.locale adalah sumber kebenaran setelah login; perangkat hanya default awal.
  // Ref mencegah pilihan bahasa lokal langsung ditimpa nilai profil yang belum diperbarui.
  const lastProfileLocale = useRef<string | null>(null);
  useEffect(() => {
    if (!profile) {
      lastProfileLocale.current = null;
      return;
    }
    if (profile.locale && lastProfileLocale.current !== profile.locale) {
      lastProfileLocale.current = profile.locale;
      if (
        (profile.locale === 'id' || profile.locale === 'en') &&
        profile.locale !== locale
      ) {
        setLocale(profile.locale);
      }
    }
  }, [profile, locale, setLocale]);

  const refreshProfile = useCallback(async () => {
    if (userId) await loadProfile(userId);
  }, [loadProfile, userId]);

  const updateProfile = useCallback(
    async (patch: ProfileUpdate) => {
      if (!supabase || !userId) {
        return { error: new Error('not_authenticated') };
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', userId)
        .select('*')
        .single();

      if (!error && data) setProfile(data);
      return { error: error ? new Error(error.message) : null };
    },
    [userId],
  );

  const signOut = useCallback(async () => {
    if (!supabase) return { error: new Error('not_configured') };
    const { error } = await supabase.auth.signOut();
    return { error: error ? new Error(error.message) : null };
  }, []);

  const loading =
    initializing || (Boolean(userId) && profileLoadedFor !== userId);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      profile,
      loading,
      profileError,
      refreshProfile,
      updateProfile,
      signOut,
    }),
    [session, profile, loading, profileError, refreshProfile, updateProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
