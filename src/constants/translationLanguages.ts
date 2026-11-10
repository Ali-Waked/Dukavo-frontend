/**
 * Languages the platform can publish, with an endonym label.
 *
 * The list mirrors `config/dukavo.php` → `locales.supported`. Labels are written
 * in each language's own script, so the picker never asks the merchant to read a
 * language they may not know to find the one they do. The backend remains the
 * authority: an unknown code is refused server-side.
 */
export interface TranslationLanguage {
  code: string
  label: string
  dir: 'ltr' | 'rtl'
}

export const TRANSLATION_LANGUAGES: readonly TranslationLanguage[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'it', label: 'Italiano', dir: 'ltr' },
  { code: 'pt', label: 'Português', dir: 'ltr' },
  { code: 'nl', label: 'Nederlands', dir: 'ltr' },
  { code: 'tr', label: 'Türkçe', dir: 'ltr' },
  { code: 'id', label: 'Bahasa Indonesia', dir: 'ltr' },
  { code: 'pl', label: 'Polski', dir: 'ltr' },
  { code: 'sv', label: 'Svenska', dir: 'ltr' },
  { code: 'da', label: 'Dansk', dir: 'ltr' },
  { code: 'ru', label: 'Русский', dir: 'ltr' },
  { code: 'uk', label: 'Українська', dir: 'ltr' },
  { code: 'fa', label: 'فارسی', dir: 'rtl' },
  { code: 'ur', label: 'اردو', dir: 'rtl' },
  { code: 'he', label: 'עברית', dir: 'rtl' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr' },
  { code: 'bn', label: 'বাংলা', dir: 'ltr' },
  { code: 'th', label: 'ไทย', dir: 'ltr' },
  { code: 'zh', label: '中文', dir: 'ltr' },
  { code: 'ja', label: '日本語', dir: 'ltr' },
  { code: 'ko', label: '한국어', dir: 'ltr' },
  { code: 'el', label: 'Ελληνικά', dir: 'ltr' },
] as const

const BY_CODE = new Map(TRANSLATION_LANGUAGES.map((language) => [language.code, language]))

export function translationLanguageLabel(code: string): string {
  return BY_CODE.get(code)?.label ?? code.toUpperCase()
}

export function isTranslationLanguage(code: string): boolean {
  return BY_CODE.has(code)
}
