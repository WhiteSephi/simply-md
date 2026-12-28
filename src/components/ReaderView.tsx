import { RefObject, useEffect, useMemo, useRef } from 'react';
import { Translations } from '../i18n';
import { renderMarkdown } from '../lib/markdown';
import { resolveLocalAssetPath } from '../lib/pathUtils';
import { toLocalAssetUrl } from '../lib/tauriApi';

interface ReaderViewProps {
  t: Translations;
  markdown: string;
  filePath?: string | null;
  searchQuery: string;
  activeMatchIndex: number;
  onMatchCountChange: (count: number) => void;
  compact?: boolean;
  scrollRef?: RefObject<HTMLDivElement | null>;
  activeSourceLine?: number | null;
  onSelectSourceLine?: (line: number) => void;
  onOpenLink?: (href: string) => void;
  onToggleTask?: (checkboxIndex: number) => void;
  pendingAnchorId?: string | null;
  onPendingAnchorHandled?: () => void;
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
  filePath = null,
  searchQuery,
  activeMatchIndex,
  onMatchCountChange,
  compact = false,
  scrollRef,
  activeSourceLine,
  onSelectSourceLine,
  onOpenLink,
  onToggleTask,
  pendingAnchorId = null,
  onPendingAnchorHandled,
}: ReaderViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { html, frontmatter } = useMemo(() => renderMarkdown(markdown), [markdown]);

  // Inject copy buttons, resolve local image paths, and enable interactive task checkboxes.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = html;

    const images = container.querySelectorAll<HTMLImageElement>('img[src]');
    images.forEach((img) => {
      const rawSrc = img.getAttribute('src') ?? '';
      const resolved = resolveLocalAssetPath(filePath, rawSrc);
      if (resolved) {
        img.src = toLocalAssetUrl(resolved);
        img.loading = 'lazy';
      }
    });

    const checkboxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    checkboxes.forEach((checkbox, idx) => {
      const list = checkbox.closest('ul, ol');
      if (list) {
        list.classList.add('contains-task-list');
      }
      if (onToggleTask) {
        checkbox.removeAttribute('disabled');
        checkbox.dataset.taskIndex = String(idx);
        checkbox.classList.add('task-checkbox-interactive');
      }
    });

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
  }, [html, filePath, onToggleTask, t.codeBlock.copy, t.codeBlock.copied]);

  // Scroll to pending cross-file anchor once rendered.
  useEffect(() => {
    if (!pendingAnchorId) return;
    const frameId = requestAnimationFrame(() => {
      const container = containerRef.current;
      const escaped =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(pendingAnchorId)
          : pendingAnchorId;
      const target =
        container?.querySelector<HTMLElement>(`[id="${escaped}"]`) ??
        document.getElementById(pendingAnchorId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      onPendingAnchorHandled?.();
    });
    return () => cancelAnimationFrame(frameId);
  }, [html, pendingAnchorId, onPendingAnchorHandled]);

  // Apply search highlights when query or active index changes.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    clearHighlights(container);
    const count = applyHighlights(container, searchQuery, activeMatchIndex);
    onMatchCountChange(count);
  }, [html, searchQuery, activeMatchIndex, onMatchCountChange]);

  // Highlight active block corresponding to cursor line in split mode.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.querySelectorAll('.sync-active-block').forEach((el) => {
      el.classList.remove('sync-active-block');
    });

    if (activeSourceLine == null) return;

    const blocks = container.querySelectorAll<HTMLElement>('[data-source-line]');
    let matched: HTMLElement | null = null;
    let fallback: HTMLElement | null = null;

    for (const el of blocks) {
      const start = Number.parseInt(el.getAttribute('data-source-line') ?? '', 10);
      const end = Number.parseInt(
        el.getAttribute('data-source-end-line') ?? String(start),
        10
      );
      if (!Number.isFinite(start)) continue;
      if (start <= activeSourceLine && activeSourceLine <= end) {
        matched = el;
      } else if (start <= activeSourceLine) {
        fallback = el;
      }
    }

    const target = matched ?? fallback;
    if (!target) return;

    target.classList.add('sync-active-block');

    const scroller = scrollRef?.current;
    if (scroller) {
      const scrollerRect = scroller.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      if (targetRect.top < scrollerRect.top || targetRect.bottom > scrollerRect.bottom) {
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [html, activeSourceLine, scrollRef]);

  const handleArticleClick = (event: React.MouseEvent<HTMLElement>) => {
    const clickedEl = event.target as HTMLElement | null;
    if (!clickedEl) return;

    if (
      onToggleTask &&
      clickedEl instanceof HTMLInputElement &&
      clickedEl.type === 'checkbox' &&
      clickedEl.dataset.taskIndex !== undefined
    ) {
      const idx = Number.parseInt(clickedEl.dataset.taskIndex, 10);
      if (Number.isFinite(idx)) {
        onToggleTask(idx);
      }
      return;
    }

    const anchor = clickedEl.closest<HTMLAnchorElement>('a[href]');
    if (anchor) {
      const rawHref = anchor.getAttribute('href')?.trim() ?? '';
      if (rawHref) {
        event.preventDefault();
        if (rawHref.startsWith('#')) {
          const rawId = rawHref.slice(1);
          const scroller =
            scrollRef?.current ??
            containerRef.current?.closest<HTMLElement>('.reader-scroll, .split-pane-preview');
          if (!rawId) {
            scroller?.scrollTo({ top: 0, behavior: 'smooth' });
            return;
          }
          let decodedId = rawId;
          try {
            decodedId = decodeURIComponent(rawId);
          } catch {
            // Keep raw fragment if percent-encoding is malformed.
          }
          const container = containerRef.current;
          const target =
            container?.querySelector<HTMLElement>(`[id="${CSS.escape(decodedId)}"]`) ??
            document.getElementById(decodedId);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return;
        }
        onOpenLink?.(rawHref);
      }
      return;
    }

    if (!onSelectSourceLine) return;
    const selection = window.getSelection()?.toString();
    if (selection && selection.length > 0) return;

    if (clickedEl.closest('.code-copy-btn')) return;

    const block = clickedEl.closest<HTMLElement>('[data-source-line]');
    if (!block) return;

    const line = Number.parseInt(block.getAttribute('data-source-line') ?? '', 10);
    if (Number.isFinite(line)) {
      onSelectSourceLine(line);
    }
  };

  return (
    <div
      ref={scrollRef}
      className={compact ? 'split-pane-preview' : 'reader-scroll'}
    >
      {frontmatter.length > 0 && (
        <details
          className={`frontmatter-card ${compact ? '' : 'reader-container'}`}
          open
        >
          <summary className="frontmatter-summary">{t.frontmatter.title}</summary>
          <dl className="frontmatter-grid">
            {frontmatter.map((entry) => (
              <div key={entry.key} className="frontmatter-row">
                <dt>{entry.key}</dt>
                <dd>{entry.value}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <article
        ref={containerRef}
        className={`markdown-body ${compact ? '' : 'reader-container'}`}
        onClick={handleArticleClick}
      />
    </div>
  );
}
