import { extractFrontmatter } from './frontmatter';

export interface DocumentStats {
  words: number;
  chars: number;
  readingMinutes: number;
}

export function computeDocumentStats(markdown: string): DocumentStats {
  const chars = markdown.length;
  const fm = extractFrontmatter(markdown);
  const body = fm ? fm.body : markdown;

  const cleaned = body
    .replace(/^ {0,3}(?:`{3,}|~{3,}).*$/gm, ' ')
    .replace(/[#>*_~`|[\]()]+/g, ' ')
    .trim();

  const words = cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));

  return { words, chars, readingMinutes };
}
