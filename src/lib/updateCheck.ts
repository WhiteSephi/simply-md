export const GITHUB_LATEST_RELEASE_API =
  'https://api.github.com/repos/WhiteSephi/simply-md/releases/latest';
export const GITHUB_RELEASES_URL =
  'https://github.com/WhiteSephi/simply-md/releases';

export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available';
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
}

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^[vV]/, '');
}

export function compareSemver(a: string, b: string): number {
  const partsA = normalizeVersion(a)
    .split('-')[0]
    .split('.')
    .map((p) => Number.parseInt(p, 10) || 0);
  const partsB = normalizeVersion(b)
    .split('-')[0]
    .split('.')
    .map((p) => Number.parseInt(p, 10) || 0);

  const length = Math.max(partsA.length, partsB.length, 3);
  for (let i = 0; i < length; i += 1) {
    const valA = partsA[i] ?? 0;
    const valB = partsB[i] ?? 0;
    if (valA < valB) return -1;
    if (valA > valB) return 1;
  }
  return 0;
}

export async function checkForUpdates(
  currentVersion: string,
  fetchImpl: typeof fetch = fetch
): Promise<UpdateCheckResult> {
  const response = await fetchImpl(GITHUB_LATEST_RELEASE_API, {
    headers: {
      Accept: 'application/vnd.github+json',
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub API HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    tag_name?: unknown;
    html_url?: unknown;
  };

  if (typeof data.tag_name !== 'string' || !data.tag_name.trim()) {
    throw new Error('Release tag missing in GitHub API response');
  }

  const normalizedCurrent = normalizeVersion(currentVersion);
  const normalizedLatest = normalizeVersion(data.tag_name);
  const releaseUrl =
    typeof data.html_url === 'string' && data.html_url.startsWith('https://')
      ? data.html_url
      : GITHUB_RELEASES_URL;

  const status =
    compareSemver(normalizedCurrent, normalizedLatest) < 0
      ? 'update-available'
      : 'up-to-date';

  return {
    status,
    currentVersion: normalizedCurrent,
    latestVersion: normalizedLatest,
    releaseUrl,
  };
}
