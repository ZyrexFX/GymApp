import { AccessibilityInfo, Platform } from 'react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const REDUCE_MOTION_STORAGE_KEY = 'physiq.reduceMotion';

type ReduceMotionContextValue = {
  /** Effective value: app preference or the device setting. */
  reduceMotion: boolean;
  appPreference: boolean;
  systemPreference: boolean;
  setAppPreference: (enabled: boolean) => void;
};

const ReduceMotionContext = createContext<ReduceMotionContextValue | null>(null);

export function resolveReduceMotion(appPreference: boolean, systemPreference: boolean): boolean {
  return appPreference || systemPreference;
}

function readWebSystemPreference(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getInitialSystemPreference(): boolean {
  return Platform.OS === 'web' ? readWebSystemPreference() : false;
}

export function ReduceMotionProvider({ children }: { children: ReactNode }) {
  const [appPreference, setAppPreferenceState] = useState(false);
  const [systemPreference, setSystemPreference] = useState(getInitialSystemPreference);

  useEffect(() => {
    let mounted = true;
    void AsyncStorage.getItem(REDUCE_MOTION_STORAGE_KEY)
      .then((stored) => {
        if (mounted && stored === '1') setAppPreferenceState(true);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onChange = () => setSystemPreference(query.matches);
      onChange();
      if (typeof query.addEventListener === 'function') {
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
      }
      query.addListener(onChange);
      return () => query.removeListener(onChange);
    }

    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setSystemPreference(enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setSystemPreference,
    );
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  const setAppPreference = useCallback((enabled: boolean) => {
    setAppPreferenceState(enabled);
    void AsyncStorage.setItem(REDUCE_MOTION_STORAGE_KEY, enabled ? '1' : '0').catch(
      () => undefined,
    );
  }, []);

  const value = useMemo<ReduceMotionContextValue>(
    () => ({
      reduceMotion: resolveReduceMotion(appPreference, systemPreference),
      appPreference,
      systemPreference,
      setAppPreference,
    }),
    [appPreference, setAppPreference, systemPreference],
  );

  return <ReduceMotionContext.Provider value={value}>{children}</ReduceMotionContext.Provider>;
}

export function useReduceMotion(): ReduceMotionContextValue {
  const value = useContext(ReduceMotionContext);
  if (!value) throw new Error('useReduceMotion must be used inside ReduceMotionProvider');
  return value;
}
