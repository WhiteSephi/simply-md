import { Locale } from '../types';
import { de } from './de';
import { en } from './en';

export type Translations = typeof de | typeof en;

export function detectInitialLocale(): Locale {
  const navLang = (navigator.language || 'en').toLowerCase();
  return navLang.startsWith('de') ? 'de' : 'en';
}

export function getTranslations(locale: Locale): Translations {
  return locale === 'de' ? de : en;
}
