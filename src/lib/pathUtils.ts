export function getBaseName(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export function normalizePathKey(path: string): string {
  const trimmed = path.trim();
  const isWindowsPath = /^[a-zA-Z]:[/\\]/.test(trimmed) || trimmed.startsWith('\\\\');
  const unified = trimmed.replace(/\\/g, '/');
  return isWindowsPath ? unified.toLowerCase() : unified;
}
