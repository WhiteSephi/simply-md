import { describe, expect, it, vi } from 'vitest';
import {
  checkForUpdates,
  compareSemver,
  GITHUB_RELEASES_URL,
  normalizeVersion,
} from '../src/lib/updateCheck';

describe('updateCheck', () => {
  it('normalizes version strings by trimming whitespace and leading v', () => {
    expect(normalizeVersion('v0.9.1')).toBe('0.9.1');
    expect(normalizeVersion(' V1.2.3 ')).toBe('1.2.3');
    expect(normalizeVersion('0.10.0')).toBe('0.10.0');
  });

  it('compares semantic versions numerically including multi-digit segments', () => {
    expect(compareSemver('0.9.1', '0.10.0')).toBe(-1);
    expect(compareSemver('v0.10.0', '0.9.1')).toBe(1);
    expect(compareSemver('0.8.1', 'v0.8.1')).toBe(0);
    expect(compareSemver('1.0', '1.0.0')).toBe(0);
  });

  it('reports up-to-date when latest release matches or is older', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tag_name: 'v0.9.1',
        html_url: 'https://github.com/WhiteSephi/simply-md/releases/tag/v0.9.1',
      }),
    }) as unknown as typeof fetch;

    const result = await checkForUpdates('0.9.1', fetchMock);
    expect(result).toEqual({
      status: 'up-to-date',
      currentVersion: '0.9.1',
      latestVersion: '0.9.1',
      releaseUrl: 'https://github.com/WhiteSephi/simply-md/releases/tag/v0.9.1',
    });
  });

  it('reports update-available when a newer release exists and falls back to releases URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tag_name: 'v0.10.0',
        html_url: 'http://insecure.example/release',
      }),
    }) as unknown as typeof fetch;

    const result = await checkForUpdates('0.9.1', fetchMock);
    expect(result).toEqual({
      status: 'update-available',
      currentVersion: '0.9.1',
      latestVersion: '0.10.0',
      releaseUrl: GITHUB_RELEASES_URL,
    });
  });

  it('throws on non-OK HTTP responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
    }) as unknown as typeof fetch;

    await expect(checkForUpdates('0.9.1', fetchMock)).rejects.toThrow(
      'GitHub API HTTP 403'
    );
  });
});
