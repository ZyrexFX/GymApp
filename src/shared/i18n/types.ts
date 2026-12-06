export const locales = ['id', 'en'] as const;

export type Locale = (typeof locales)[number];

export type TranslationValue = string | TranslationValue[] | { [key: string]: TranslationValue };

export type TranslationTree = { [key: string]: TranslationValue };

export type TranslationParams = Record<string, string | number>;

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (locales as readonly string[]).includes(value);
}
