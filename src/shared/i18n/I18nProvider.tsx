import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { detectDeviceLocale, persistLocale, readStoredLocale } from './locale';
import { resources } from './resources';
import type { Locale, TranslationParams, TranslationTree, TranslationValue } from './types';

type I18nContextValue = {
  locale: Locale;
  ready: boolean;
  setLocale: (locale: Locale) => void;
  t: (key: string, params?: TranslationParams) => string;
  tList: (key: string) => string[];
};

const I18nContext = createContext<I18nContextValue | null>(null);

function lookupValue(tree: TranslationTree, key: string): TranslationValue | null {
  const parts = key.split('.');
  let node: TranslationValue | undefined = tree;

  for (const part of parts) {
    if (typeof node !== 'object' || node === null || Array.isArray(node)) return null;
    node = node[part];
  }

  return node ?? null;
}

function lookup(tree: TranslationTree, key: string): string | null {
  const value = lookupValue(tree, key);
  return typeof value === 'string' ? value : null;
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectDeviceLocale);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  useEffect(() => {
    let mounted = true;
    void readStoredLocale().then((stored) => {
      if (!mounted) return;
      if (stored) setLocaleState(stored);
      setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    void persistLocale(next);
  }, []);

  const t = useCallback(
    (key: string, params?: TranslationParams) => {
      const primary = lookup(resources[locale] as TranslationTree, key);
      const fallback = primary ?? lookup(resources.en as TranslationTree, key);
      if (fallback === null) {
        if (__DEV__) console.warn(`[i18n] Missing key: ${key}`);
        return key;
      }
      return interpolate(fallback, params);
    },
    [locale],
  );

  const tList = useCallback(
    (key: string) => {
      const value =
        lookupValue(resources[locale] as TranslationTree, key) ??
        lookupValue(resources.en as TranslationTree, key);
      if (!Array.isArray(value)) return [];
      return value.filter((item): item is string => typeof item === 'string');
    },
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, ready, setLocale, t, tList }),
    [locale, ready, setLocale, t, tList],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}
