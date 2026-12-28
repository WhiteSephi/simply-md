import DOMPurify from 'dompurify';
import hljs from 'highlight.js';
import { Marked, TokensList } from 'marked';
import { HeadingItem } from '../types';
import { extractFrontmatter, FrontmatterEntry } from './frontmatter';

export interface RenderedMarkdown {
  html: string;
  headings: HeadingItem[];
  frontmatter: FrontmatterEntry[];
}

const ALERT_LABELS: Record<string, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-') || 'section';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderMarkdown(markdown: string): RenderedMarkdown {
  const headings: HeadingItem[] = [];
  const slugCounts = new Map<string, number>();
  const fm = extractFrontmatter(markdown);
  const bodyMarkdown = fm ? fm.body : markdown;

  const marked = new Marked({
    gfm: true,
    breaks: false,
  });

  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const innerHtml = this.parser.parseInline(tokens);
        const plainText = innerHtml.replace(/<[^>]*>/g, '').trim();
        const baseSlug = slugify(plainText);
        const count = slugCounts.get(baseSlug) ?? 0;
        slugCounts.set(baseSlug, count + 1);
        const id = count === 0 ? baseSlug : `${baseSlug}-${count}`;

        if (depth <= 4) {
          headings.push({
            id,
            text: plainText,
            level: depth,
          });
        }

        return `<h${depth} id="${id}">${innerHtml}</h${depth}>\n`;
      },
      blockquote({ tokens }) {
        const bodyHtml = this.parser.parse(tokens);
        const match = bodyHtml.match(
          /^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:<br\s*\/?>|\r?\n|\s+)?([\s\S]*?)<\/p>([\s\S]*)$/i
        );
        if (match) {
          const typeLower = match[1].toLowerCase();
          const titleLabel = ALERT_LABELS[typeLower] ?? match[1];
          const firstParagraphBody = match[2].trim();
          const rest = match[3] ?? '';
          const contentHtml = firstParagraphBody
            ? `<p>${firstParagraphBody}</p>${rest}`
            : rest;
          return `<div class="markdown-alert markdown-alert-${typeLower}"><p class="markdown-alert-title">${titleLabel}</p>${contentHtml}</div>\n`;
        }
        return `<blockquote>\n${bodyHtml}</blockquote>\n`;
      },
      code({ text, lang }) {
        let highlighted: string;
        if (lang && hljs.getLanguage(lang)) {
          highlighted = hljs.highlight(text, { language: lang }).value;
        } else if (text.trim().length > 0) {
          highlighted = hljs.highlightAuto(text).value;
        } else {
          highlighted = escapeHtml(text);
        }

        const langClass = lang ? `language-${escapeHtml(lang)}` : '';
        return `<div class="code-block-wrapper"><pre><code class="hljs ${langClass}">${highlighted}</code></pre></div>\n`;
      },
    },
  });

  const tokenList = marked.lexer(bodyMarkdown);
  let currentLine = fm ? 1 + fm.lineOffset : 1;
  const htmlParts: string[] = [];

  for (const token of tokenList) {
    const startLine = currentLine;
    const rawLines = token.raw ? (token.raw.match(/\n/g)?.length ?? 0) : 0;
    currentLine += rawLines;
    const endLine = Math.max(startLine, currentLine - 1);

    if (token.type === 'space') {
      continue;
    }

    const singleList = Object.assign([token], { links: tokenList.links }) as TokensList;
    const blockHtml = marked.parser(singleList);
    const taggedHtml = blockHtml.replace(
      /^<([a-zA-Z0-9]+)/,
      `<$1 data-source-line="${startLine}" data-source-end-line="${endLine}"`
    );
    htmlParts.push(taggedHtml);
  }

  const rawHtml = htmlParts.join('');
  const html = DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: [
      'id',
      'type',
      'checked',
      'disabled',
      'class',
      'data-source-line',
      'data-source-end-line',
    ],
  });

  return { html, headings, frontmatter: fm?.entries ?? [] };
}

export function extractHeadings(markdown: string): HeadingItem[] {
  return renderMarkdown(markdown).headings;
}
