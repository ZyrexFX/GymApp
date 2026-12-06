import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import { isLocale, type Locale } from './types';

export const LOCALE_STORAGE_KEY = 'gymapp.locale';

export function detectDeviceLocale(): Locale {
  try {
    const language = getLocales()[0]?.languageCode?.toLowerCase();
    if (language === 'id' || language === 'in') return 'id';
  } catch {
    // getLocales can fail in unusual web embeddings; fall back to English.
  }
  return 'en';
}

export async function readStoredLocale(): Promise<Locale | null> {
  try {
    const stored = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

export async function persistLocale(locale: Locale): Promise<void> {
  try {
    await AsyncStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // The in-memory locale still works when storage is unavailable.
  }
}

export function intlLocale(locale: Locale): string {
  return locale === 'id' ? 'id-ID' : 'en-US';
}
