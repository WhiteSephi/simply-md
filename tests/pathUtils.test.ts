import { describe, expect, it } from 'vitest';
import { getBaseName, normalizePathKey } from '../src/lib/pathUtils';

describe('pathUtils', () => {
  it('extracts basenames for both Windows and Linux paths', () => {
    expect(getBaseName('C:\\Users\\demo\\notes.md')).toBe('notes.md');
    expect(getBaseName('/home/demo/Documents/README.md')).toBe('README.md');
    expect(getBaseName('local.md')).toBe('local.md');
  });

  it('normalizes Windows paths case-insensitively', () => {
    expect(normalizePathKey('C:\\Docs\\README.md')).toBe(
      normalizePathKey('c:/docs/readme.md')
    );
    expect(normalizePathKey('\\\\Server\\Share\\Doc.md')).toBe('//server/share/doc.md');
  });

  it('keeps Linux/POSIX paths case-sensitive', () => {
    expect(normalizePathKey('/home/user/Readme.md')).toBe('/home/user/Readme.md');
    expect(normalizePathKey('/home/user/Readme.md')).not.toBe(
      normalizePathKey('/home/user/readme.md')
    );
  });
});
