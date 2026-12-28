export interface FrontmatterEntry {
  key: string;
  value: string;
}

export interface ExtractedFrontmatter {
  entries: FrontmatterEntry[];
  body: string;
  lineOffset: number;
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

function unquoteValue(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function extractFrontmatter(markdown: string): ExtractedFrontmatter | null {
  const match = markdown.match(FRONTMATTER_RE);
  if (!match) {
    return null;
  }

  const rawBlock = match[1];
  const entries: FrontmatterEntry[] = [];
  const lines = rawBlock.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const listItemMatch = line.match(/^\s+-\s+(.+)$/);
    if (listItemMatch && entries.length > 0) {
      const item = unquoteValue(listItemMatch[1]);
      const prev = entries[entries.length - 1];
      prev.value = prev.value ? `${prev.value}, ${item}` : item;
      continue;
    }

    const kvMatch = line.match(/^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
    if (kvMatch) {
      entries.push({
        key: kvMatch[1].trim(),
        value: unquoteValue(kvMatch[2]),
      });
    }
  }

  if (entries.length === 0) {
    return null;
  }

  const matchedText = match[0];
  const lineOffset = matchedText.match(/\n/g)?.length ?? 0;
  const body = markdown.slice(matchedText.length);

  return { entries, body, lineOffset };
}
