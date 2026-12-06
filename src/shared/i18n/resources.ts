import authEn from '@/features/auth/i18n/en.json';
import authId from '@/features/auth/i18n/id.json';
import gameEn from '@/features/game/i18n/en.json';
import gameId from '@/features/game/i18n/id.json';
import homeEn from '@/features/home/i18n/en.json';
import homeId from '@/features/home/i18n/id.json';
import legalEn from '@/features/legal/i18n/en.json';
import legalId from '@/features/legal/i18n/id.json';
import nutritionEn from '@/features/nutrition/i18n/en.json';
import nutritionId from '@/features/nutrition/i18n/id.json';
import onboardingEn from '@/features/onboarding/i18n/en.json';
import onboardingId from '@/features/onboarding/i18n/id.json';
import profileEn from '@/features/profile/i18n/en.json';
import profileId from '@/features/profile/i18n/id.json';
import rankEn from '@/features/rank/i18n/en.json';
import rankId from '@/features/rank/i18n/id.json';
import settingsEn from '@/features/settings/i18n/en.json';
import settingsId from '@/features/settings/i18n/id.json';
import socialEn from '@/features/social/i18n/en.json';
import socialId from '@/features/social/i18n/id.json';
import storeEn from '@/features/store/i18n/en.json';
import storeId from '@/features/store/i18n/id.json';
import trainingEn from '@/features/training/i18n/en.json';
import trainingId from '@/features/training/i18n/id.json';
import commonEn from './en.json';
import commonId from './id.json';
import type { Locale, TranslationTree } from './types';

/**
 * File terjemahan dipisah per fitur supaya dua developer tidak mengedit file yang sama.
 * Tambah modul baru di sini, bukan menggabungkan teks ke satu file besar.
 */
export const resources = {
  id: {
    ...commonId,
    auth: authId,
    onboarding: onboardingId,
    home: homeId,
    training: trainingId,
    nutrition: nutritionId,
    social: socialId,
    game: gameId,
    rank: rankId,
    store: storeId,
    profile: profileId,
    settings: settingsId,
    legal: legalId,
  },
  en: {
    ...commonEn,
    auth: authEn,
    onboarding: onboardingEn,
    home: homeEn,
    training: trainingEn,
    nutrition: nutritionEn,
    social: socialEn,
    game: gameEn,
    rank: rankEn,
    store: storeEn,
    profile: profileEn,
    settings: settingsEn,
    legal: legalEn,
  },
} satisfies Record<Locale, TranslationTree>;

export type TranslationModule = keyof (typeof resources)['en'];
