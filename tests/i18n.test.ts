import { afterEach, describe, expect, it, vi } from 'vitest';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';
import { detectInitialLocale, getTranslations } from '../src/i18n';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe('i18n', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('detects German and English locales from navigator.language', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('de-DE');
    expect(detectInitialLocale()).toBe('de');

    vi.spyOn(navigator, 'language', 'get').mockReturnValue('de');
    expect(detectInitialLocale()).toBe('de');

    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
    expect(detectInitialLocale()).toBe('en');

    vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
    expect(detectInitialLocale()).toBe('en');
  });

  it('returns matching translation dictionaries', () => {
    expect(getTranslations('de')).toBe(de);
    expect(getTranslations('en')).toBe(en);
  });

  it('keeps identical translation keys in de and en', () => {
    const deKeys = collectKeys(de as unknown as Record<string, unknown>);
    const enKeys = collectKeys(en as unknown as Record<string, unknown>);
    expect(deKeys).toEqual(enKeys);
  });
});
