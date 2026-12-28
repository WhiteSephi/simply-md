export type ResolvedLinkTarget =
  | { kind: 'anchor'; id: string }
  | { kind: 'external'; url: string }
  | { kind: 'markdown'; path: string; fragment: string | null }
  | { kind: 'file'; path: string }
  | { kind: 'unresolved'; href: string }
  | { kind: 'ignore' };

const MARKDOWN_EXTENSION_RE = /\.(md|markdown|mdx|txt)$/i;
const WINDOWS_ABS_RE = /^[a-zA-Z]:[/\\]/;
const UNC_PATH_RE = /^\\\\/;

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function stripWindowsVerbatimPrefix(path: string): string {
  if (path.startsWith('\\\\?\\UNC\\') || path.startsWith('//?/UNC/')) {
    return `\\\\${path.slice(8)}`;
  }
  if (path.startsWith('\\\\?\\') || path.startsWith('//?/')) {
    return path.slice(4);
  }
  return path;
}

export function getBaseName(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export function normalizePathKey(path: string): string {
  const stripped = stripWindowsVerbatimPrefix(path.trim());
  const isWindowsPath = WINDOWS_ABS_RE.test(stripped) || UNC_PATH_RE.test(stripped);
  const unified = stripped.replace(/\\/g, '/');
  return isWindowsPath ? unified.toLowerCase() : unified;
}

function getParentDirectory(filePath: string): string {
  const stripped = stripWindowsVerbatimPrefix(filePath.trim());
  const lastSlash = Math.max(stripped.lastIndexOf('/'), stripped.lastIndexOf('\\'));
  if (lastSlash === -1) return '';
  if (lastSlash === 0) return '/';
  if (lastSlash === 2 && /^[a-zA-Z]:/.test(stripped)) {
    return stripped.slice(0, 3);
  }
  return stripped.slice(0, lastSlash);
}

function collapsePath(rawPath: string, useBackslash: boolean): string {
  const sep = useBackslash ? '\\' : '/';
  const unified = rawPath.replace(/\\/g, '/');

  let prefix = '';
  let rest = unified;

  if (/^\/\/[^/]+\/[^/]+/.test(unified)) {
    const match = unified.match(/^(\/\/[^/]+\/[^/]+)(\/.*)?$/);
    if (match) {
      prefix = useBackslash ? match[1].replace(/\//g, '\\') : match[1];
      rest = match[2] ?? '';
    }
  } else if (/^[a-zA-Z]:/.test(unified)) {
    prefix = unified.slice(0, 2);
    rest = unified.slice(2);
    if (rest.startsWith('/')) {
      prefix += sep;
      rest = rest.slice(1);
    }
  } else if (unified.startsWith('/')) {
    prefix = sep;
    rest = unified.slice(1);
  }

  const stack: string[] = [];
  for (const segment of rest.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (stack.length > 0 && stack[stack.length - 1] !== '..') {
        stack.pop();
      } else if (!prefix) {
        stack.push('..');
      }
      continue;
    }
    stack.push(segment);
  }

  const body = stack.join(sep);
  if (!prefix) return body;
  if (!body) return prefix;
  return prefix.endsWith(sep) ? `${prefix}${body}` : `${prefix}${sep}${body}`;
}

export function resolveLinkTarget(
  baseFilePath: string | null,
  rawHref: string
): ResolvedLinkTarget {
  const trimmed = rawHref.trim();
  if (!trimmed) {
    return { kind: 'ignore' };
  }

  if (trimmed.startsWith('#')) {
    return { kind: 'anchor', id: safeDecodeURIComponent(trimmed.slice(1)) };
  }

  if (/^https:\/\//i.test(trimmed)) {
    return { kind: 'external', url: trimmed };
  }

  if (/^(javascript|data|vbscript|mailto):/i.test(trimmed) || /^http:\/\//i.test(trimmed)) {
    return { kind: 'ignore' };
  }

  let working = trimmed;
  let fragment: string | null = null;
  const hashIndex = working.indexOf('#');
  if (hashIndex !== -1) {
    const rawFragment = working.slice(hashIndex + 1);
    fragment = rawFragment ? safeDecodeURIComponent(rawFragment) : null;
    working = working.slice(0, hashIndex);
  }

  const queryIndex = working.indexOf('?');
  if (queryIndex !== -1) {
    working = working.slice(0, queryIndex);
  }

  let decodedPath: string;
  let isFileUri = false;
  if (/^file:\/\//i.test(working)) {
    isFileUri = true;
    const withoutScheme = working.replace(/^file:\/\/(?:localhost)?/i, '');
    decodedPath = safeDecodeURIComponent(withoutScheme);
    if (/^\/[a-zA-Z]:[/\\]/.test(decodedPath)) {
      decodedPath = decodedPath.slice(1);
    }
  } else {
    decodedPath = safeDecodeURIComponent(working);
  }

  if (!decodedPath) {
    return { kind: 'ignore' };
  }

  const cleanedTarget = stripWindowsVerbatimPrefix(decodedPath);
  const isTargetWindowsAbs =
    WINDOWS_ABS_RE.test(cleanedTarget) || UNC_PATH_RE.test(cleanedTarget);
  const isTargetPosixAbs = !isTargetWindowsAbs && cleanedTarget.startsWith('/');

  let resolvedPath: string;
  if (isFileUri || isTargetWindowsAbs || isTargetPosixAbs) {
    const useBackslash = isTargetWindowsAbs;
    resolvedPath = collapsePath(cleanedTarget, useBackslash);
  } else {
    if (!baseFilePath) {
      return { kind: 'unresolved', href: trimmed };
    }
    const baseDir = getParentDirectory(baseFilePath);
    const useBackslash =
      WINDOWS_ABS_RE.test(baseDir) || UNC_PATH_RE.test(baseDir) || baseDir.includes('\\');
    const joined = baseDir ? `${baseDir}/${cleanedTarget}` : cleanedTarget;
    resolvedPath = collapsePath(joined, useBackslash);
  }

  if (MARKDOWN_EXTENSION_RE.test(resolvedPath)) {
    return { kind: 'markdown', path: resolvedPath, fragment };
  }

  return { kind: 'file', path: resolvedPath };
}

export function resolveLocalAssetPath(
  baseFilePath: string | null,
  rawSrc: string
): string | null {
  const trimmed = rawSrc.trim();
  if (!trimmed) {
    return null;
  }

  if (
    trimmed.startsWith('#') ||
    /^(https?|data|blob|asset):/i.test(trimmed) ||
    /^http:\/\/asset\.localhost/i.test(trimmed)
  ) {
    return null;
  }

  let working = trimmed;
  const hashIndex = working.indexOf('#');
  if (hashIndex !== -1) {
    working = working.slice(0, hashIndex);
  }
  const queryIndex = working.indexOf('?');
  if (queryIndex !== -1) {
    working = working.slice(0, queryIndex);
  }

  let decodedPath: string;
  let isFileUri = false;
  if (/^file:\/\//i.test(working)) {
    isFileUri = true;
    const withoutScheme = working.replace(/^file:\/\/(?:localhost)?/i, '');
    decodedPath = safeDecodeURIComponent(withoutScheme);
    if (/^\/[a-zA-Z]:[/\\]/.test(decodedPath)) {
      decodedPath = decodedPath.slice(1);
    }
  } else {
    decodedPath = safeDecodeURIComponent(working);
  }

  if (!decodedPath) {
    return null;
  }

  const cleanedTarget = stripWindowsVerbatimPrefix(decodedPath);
  const isTargetWindowsAbs =
    WINDOWS_ABS_RE.test(cleanedTarget) || UNC_PATH_RE.test(cleanedTarget);
  const isTargetPosixAbs = !isTargetWindowsAbs && cleanedTarget.startsWith('/');

  if (isFileUri || isTargetWindowsAbs || isTargetPosixAbs) {
    return collapsePath(cleanedTarget, isTargetWindowsAbs);
  }

  if (!baseFilePath) {
    return null;
  }

  const baseDir = getParentDirectory(baseFilePath);
  const useBackslash =
    WINDOWS_ABS_RE.test(baseDir) || UNC_PATH_RE.test(baseDir) || baseDir.includes('\\');
  const joined = baseDir ? `${baseDir}/${cleanedTarget}` : cleanedTarget;
  return collapsePath(joined, useBackslash);
}
