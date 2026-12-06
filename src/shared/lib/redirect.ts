import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

/**
 * URL balik untuk tautan auth (konfirmasi email, reset kata sandi).
 * Web memakai origin saat ini supaya preview deploy dan localhost sama-sama jalan.
 */
export function authRedirectTo(path: string): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}${path}`;
  }
  return Linking.createURL(path);
}
