import { Locale } from '../types';
import { de } from './de';
import { en } from './en';

const STORAGE_KEY = 'simply-md-locale';

export type Translations = typeof de | typeof en;

export function detectInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'de' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }

  const navLang = (navigator.language || 'en').toLowerCase();
  return navLang.startsWith('de') ? 'de' : 'en';
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Ignore storage access errors.
  }
}

export function getTranslations(locale: Locale): Translations {
  return locale === 'de' ? de : en;
}
