import { RefObject, useEffect, useMemo, useRef } from 'react';
import { Translations } from '../i18n';
import { renderMarkdown } from '../lib/markdown';

interface ReaderViewProps {
  t: Translations;
  markdown: string;
  searchQuery: string;
  activeMatchIndex: number;
  onMatchCountChange: (count: number) => void;
  compact?: boolean;
  scrollRef?: RefObject<HTMLDivElement | null>;
}

function clearHighlights(container: HTMLElement): void {
  const marks = container.querySelectorAll('mark.search-hit');
  marks.forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    parent.replaceChild(document.createTextNode(mark.textContent ?? ''), mark);
    parent.normalize();
  });
}

function applyHighlights(
  container: HTMLElement,
  query: string,
  activeIndex: number
): number {
  const trimmed = query.trim();
  if (!trimmed) {
    return 0;
  }

  const lowerQuery = trimmed.toLowerCase();
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest('.code-copy-btn')) return NodeFilter.FILTER_REJECT;
      return node.nodeValue && node.nodeValue.toLowerCase().includes(lowerQuery)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_SKIP;
    },
  });

  const textNodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    textNodes.push(current as Text);
    current = walker.nextNode();
  }

  const hits: HTMLElement[] = [];

  for (const textNode of textNodes) {
    const text = textNode.nodeValue ?? '';
    const lowerText = text.toLowerCase();
    let startIdx = 0;
    let matchIdx = lowerText.indexOf(lowerQuery, startIdx);
    if (matchIdx === -1) continue;

    const fragment = document.createDocumentFragment();
    while (matchIdx !== -1) {
      if (matchIdx > startIdx) {
        fragment.appendChild(document.createTextNode(text.slice(startIdx, matchIdx)));
      }
      const mark = document.createElement('mark');
      mark.className = 'search-hit';
      mark.textContent = text.slice(matchIdx, matchIdx + trimmed.length);
      fragment.appendChild(mark);
      hits.push(mark);

      startIdx = matchIdx + trimmed.length;
      matchIdx = lowerText.indexOf(lowerQuery, startIdx);
    }

    if (startIdx < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(startIdx)));
    }

    textNode.parentNode?.replaceChild(fragment, textNode);
  }

  if (hits.length > 0) {
    const safeIdx = ((activeIndex % hits.length) + hits.length) % hits.length;
    const activeEl = hits[safeIdx];
    activeEl.classList.add('search-hit-active');
    activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return hits.length;
}

export function ReaderView({
  t,
  markdown,
  searchQuery,
  activeMatchIndex,
  onMatchCountChange,
  compact = false,
  scrollRef,
}: ReaderViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { html } = useMemo(() => renderMarkdown(markdown), [markdown]);

  // Inject copy buttons on code blocks whenever HTML updates.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = html;

    const tables = container.querySelectorAll('table');
    tables.forEach((table) => {
      if (table.parentElement?.classList.contains('table-wrapper')) return;
      const wrapper = document.createElement('div');
      wrapper.className = 'table-wrapper';
      table.parentNode?.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });

    const wrappers = container.querySelectorAll('.code-block-wrapper');
    wrappers.forEach((wrapper) => {
      const codeEl = wrapper.querySelector('code');
      if (!codeEl) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'code-copy-btn';
      btn.textContent = t.codeBlock.copy;
      btn.addEventListener('click', () => {
        const text = codeEl.textContent ?? '';
        void navigator.clipboard.writeText(text).then(() => {
          btn.textContent = t.codeBlock.copied;
          setTimeout(() => {
            btn.textContent = t.codeBlock.copy;
          }, 1500);
        });
      });

      wrapper.appendChild(btn);
    });
  }, [html, t.codeBlock.copy, t.codeBlock.copied]);

  // Apply search highlights when query or active index changes.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    clearHighlights(container);
    const count = applyHighlights(container, searchQuery, activeMatchIndex);
    onMatchCountChange(count);
  }, [html, searchQuery, activeMatchIndex, onMatchCountChange]);

  return (
    <div
      ref={scrollRef}
      className={compact ? 'split-pane-preview' : 'reader-scroll'}
    >
      <article
        ref={containerRef}
        className={`markdown-body ${compact ? '' : 'reader-container'}`}
      />
    </div>
  );
}
