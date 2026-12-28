import { useCallback, useEffect, useRef, useState } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown as markdownLang } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { EditorState } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { Translations } from '../i18n';
import { ReaderView } from './ReaderView';

interface SplitEditorProps {
  t: Translations;
  markdown: string;
  filePath?: string | null;
  resolvedTheme: 'light' | 'dark';
  searchQuery: string;
  activeMatchIndex: number;
  onMatchCountChange: (count: number) => void;
  onChange: (nextMarkdown: string) => void;
  onOpenLink?: (href: string) => void;
  onToggleTask?: (checkboxIndex: number) => void;
  pendingAnchorId?: string | null;
  onPendingAnchorHandled?: () => void;
}

interface ScrollAnchor {
  line: number;
  top: number;
}

const markdownHighlightStyle = HighlightStyle.define([
  { tag: tags.heading, fontWeight: '700', color: 'var(--accent)' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: tags.monospace, fontFamily: 'var(--font-mono)', color: 'var(--hljs-keyword)' },
  { tag: tags.link, color: 'var(--accent)', textDecoration: 'underline' },
  { tag: tags.quote, color: 'var(--text-secondary)', fontStyle: 'italic' },
]);

function getPreviewAnchors(previewEl: HTMLElement): ScrollAnchor[] {
  const containerTop = previewEl.getBoundingClientRect().top;
  const currentScroll = previewEl.scrollTop;
  const elements = previewEl.querySelectorAll<HTMLElement>('[data-source-line]');
  const anchors: ScrollAnchor[] = [];

  elements.forEach((el) => {
    const lineAttr = el.getAttribute('data-source-line');
    if (!lineAttr) return;
    const line = Number.parseInt(lineAttr, 10);
    if (!Number.isFinite(line)) return;
    const top = el.getBoundingClientRect().top - containerTop + currentScroll;
    anchors.push({ line, top });
  });

  anchors.sort((a, b) => a.line - b.line);
  return anchors;
}

export function SplitEditor({
  t,
  markdown,
  filePath = null,
  resolvedTheme,
  searchQuery,
  activeMatchIndex,
  onMatchCountChange,
  onChange,
  onOpenLink,
  onToggleTask,
  pendingAnchorId = null,
  onPendingAnchorHandled,
}: SplitEditorProps) {
  const editorHostRef = useRef<HTMLDivElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isInternalChangeRef = useRef(false);
  const syncLockRef = useRef<'editor' | 'preview' | null>(null);
  const syncUnlockTimerRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [splitPercent, setSplitPercent] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [activeSourceLine, setActiveSourceLine] = useState<number | null>(1);

  const lockSync = useCallback((source: 'editor' | 'preview') => {
    syncLockRef.current = source;
    if (syncUnlockTimerRef.current !== null) {
      window.clearTimeout(syncUnlockTimerRef.current);
    }
    syncUnlockTimerRef.current = window.setTimeout(() => {
      syncLockRef.current = null;
      syncUnlockTimerRef.current = null;
    }, 80);
  }, []);

  const handleSelectSourceLine = useCallback(
    (line: number) => {
      setActiveSourceLine(line);
      const view = viewRef.current;
      if (!view) return;

      const totalLines = view.state.doc.lines;
      const clampedLine = Math.max(1, Math.min(totalLines, line));
      const lineObj = view.state.doc.line(clampedLine);

      lockSync('preview');
      view.dispatch({
        selection: { anchor: lineObj.from },
        effects: EditorView.scrollIntoView(lineObj.from, { y: 'center' }),
      });
      view.focus();
    },
    [lockSync]
  );

  useEffect(() => {
    const host = editorHostRef.current;
    if (!host) return;

    const theme = EditorView.theme(
      {
        '&': {
          height: '100%',
          backgroundColor: 'var(--bg-primary)',
          color: 'var(--text-primary)',
          fontSize: '14px',
        },
        '.cm-scroller': {
          fontFamily: 'var(--font-mono)',
          lineHeight: '1.6',
          padding: '16px 8px',
        },
        '.cm-gutters': {
          backgroundColor: 'var(--bg-primary)',
          color: 'var(--text-muted)',
          borderRight: '1px solid var(--border)',
        },
        '.cm-activeLine': {
          backgroundColor: 'var(--accent-soft)',
        },
        '.cm-activeLineGutter': {
          backgroundColor: 'var(--accent-soft)',
          color: 'var(--accent)',
          fontWeight: '600',
        },
        '.cm-cursor': {
          borderLeftColor: 'var(--accent)',
        },
        '&.cm-focused': {
          outline: 'none',
        },
      },
      { dark: resolvedTheme === 'dark' }
    );

    const state = EditorState.create({
      doc: markdown,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        markdownLang({ codeLanguages: languages }),
        syntaxHighlighting(markdownHighlightStyle),
        EditorView.lineWrapping,
        theme,
        EditorView.updateListener.of((update) => {
          if (update.selectionSet || update.docChanged) {
            const lineNum = update.state.doc.lineAt(
              update.state.selection.main.head
            ).number;
            setActiveSourceLine(lineNum);
          }
          if (!update.docChanged) return;
          isInternalChangeRef.current = true;
          onChangeRef.current(update.state.doc.toString());
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: host,
    });
    viewRef.current = view;

    const editorScroller = view.scrollDOM;
    const previewEl = previewScrollRef.current;

    const handleEditorScroll = () => {
      if (!previewEl || syncLockRef.current === 'preview') return;

      const maxEditorScroll = editorScroller.scrollHeight - editorScroller.clientHeight;
      const maxPreviewScroll = previewEl.scrollHeight - previewEl.clientHeight;
      if (maxPreviewScroll <= 0) return;

      lockSync('editor');

      if (editorScroller.scrollTop <= 1) {
        previewEl.scrollTop = 0;
        return;
      }
      if (maxEditorScroll > 0 && editorScroller.scrollTop >= maxEditorScroll - 2) {
        previewEl.scrollTop = maxPreviewScroll;
        return;
      }

      const anchors = getPreviewAnchors(previewEl);
      if (anchors.length === 0) {
        const ratio = maxEditorScroll > 0 ? editorScroller.scrollTop / maxEditorScroll : 0;
        previewEl.scrollTop = ratio * maxPreviewScroll;
        return;
      }

      const block = view.lineBlockAtHeight(editorScroller.scrollTop);
      const lineInfo = view.state.doc.lineAt(block.from);
      const frac = block.height > 0 ? (editorScroller.scrollTop - block.top) / block.height : 0;
      const exactLine = lineInfo.number + Math.max(0, Math.min(1, frac));

      let targetTop = 0;
      if (exactLine <= anchors[0].line) {
        const ratio = (exactLine - 1) / Math.max(1, anchors[0].line - 1);
        targetTop = Math.max(0, ratio * anchors[0].top);
      } else if (exactLine >= anchors[anchors.length - 1].line) {
        const last = anchors[anchors.length - 1];
        const totalLines = Math.max(last.line + 1, view.state.doc.lines);
        const ratio = (exactLine - last.line) / Math.max(1, totalLines - last.line);
        targetTop = last.top + ratio * Math.max(0, maxPreviewScroll - last.top);
      } else {
        for (let i = 0; i < anchors.length - 1; i++) {
          const curr = anchors[i];
          const next = anchors[i + 1];
          if (exactLine >= curr.line && exactLine <= next.line) {
            const span = Math.max(1, next.line - curr.line);
            const ratio = (exactLine - curr.line) / span;
            targetTop = curr.top + ratio * (next.top - curr.top);
            break;
          }
        }
      }

      previewEl.scrollTop = Math.max(0, Math.min(maxPreviewScroll, targetTop));
    };

    const handlePreviewScroll = () => {
      if (!previewEl || syncLockRef.current === 'editor') return;

      const maxPreviewScroll = previewEl.scrollHeight - previewEl.clientHeight;
      const maxEditorScroll = editorScroller.scrollHeight - editorScroller.clientHeight;
      if (maxEditorScroll <= 0) return;

      lockSync('preview');

      if (previewEl.scrollTop <= 1) {
        editorScroller.scrollTop = 0;
        return;
      }
      if (maxPreviewScroll > 0 && previewEl.scrollTop >= maxPreviewScroll - 2) {
        editorScroller.scrollTop = maxEditorScroll;
        return;
      }

      const anchors = getPreviewAnchors(previewEl);
      if (anchors.length === 0) {
        const ratio = maxPreviewScroll > 0 ? previewEl.scrollTop / maxPreviewScroll : 0;
        editorScroller.scrollTop = ratio * maxEditorScroll;
        return;
      }

      const scrollTop = previewEl.scrollTop;
      let exactLine = 1;

      if (scrollTop <= anchors[0].top) {
        const ratio = anchors[0].top > 0 ? scrollTop / anchors[0].top : 0;
        exactLine = 1 + ratio * Math.max(0, anchors[0].line - 1);
      } else if (scrollTop >= anchors[anchors.length - 1].top) {
        const last = anchors[anchors.length - 1];
        const totalLines = view.state.doc.lines;
        const remaining = Math.max(1, maxPreviewScroll - last.top);
        const ratio = (scrollTop - last.top) / remaining;
        exactLine = last.line + ratio * Math.max(0, totalLines - last.line);
      } else {
        for (let i = 0; i < anchors.length - 1; i++) {
          const curr = anchors[i];
          const next = anchors[i + 1];
          if (scrollTop >= curr.top && scrollTop <= next.top) {
            const span = Math.max(1, next.top - curr.top);
            const ratio = (scrollTop - curr.top) / span;
            exactLine = curr.line + ratio * (next.line - curr.line);
            break;
          }
        }
      }

      const totalLines = view.state.doc.lines;
      const intLine = Math.max(1, Math.min(totalLines, Math.floor(exactLine)));
      const subFrac = Math.max(0, exactLine - intLine);
      const lineObj = view.state.doc.line(intLine);
      const block = view.lineBlockAt(lineObj.from);
      const targetTop = block.top + subFrac * block.height;

      editorScroller.scrollTop = Math.max(0, Math.min(maxEditorScroll, targetTop));
    };

    editorScroller.addEventListener('scroll', handleEditorScroll, { passive: true });
    previewEl?.addEventListener('scroll', handlePreviewScroll, { passive: true });

    return () => {
      editorScroller.removeEventListener('scroll', handleEditorScroll);
      previewEl?.removeEventListener('scroll', handlePreviewScroll);
      if (syncUnlockTimerRef.current !== null) {
        window.clearTimeout(syncUnlockTimerRef.current);
      }
      view.destroy();
      viewRef.current = null;
    };
  }, [resolvedTheme]);

  // Sync external markdown updates into CodeMirror.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (isInternalChangeRef.current) {
      isInternalChangeRef.current = false;
      return;
    }
    const current = view.state.doc.toString();
    if (current !== markdown) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: markdown },
      });
    }
  }, [markdown]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (event: MouseEvent) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const raw = ((event.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(75, Math.max(25, raw));
      setSplitPercent(clamped);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  return (
    <div ref={containerRef} className="split-container">
      <div
        style={{
          width: `${splitPercent}%`,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
        }}
      >
        <ReaderView
          t={t}
          markdown={markdown}
          filePath={filePath}
          searchQuery={searchQuery}
          activeMatchIndex={activeMatchIndex}
          onMatchCountChange={onMatchCountChange}
          scrollRef={previewScrollRef}
          activeSourceLine={activeSourceLine}
          onSelectSourceLine={handleSelectSourceLine}
          onOpenLink={onOpenLink}
          onToggleTask={onToggleTask}
          pendingAnchorId={pendingAnchorId}
          onPendingAnchorHandled={onPendingAnchorHandled}
          compact
        />
      </div>
      <div
        className={`split-divider ${isDragging ? 'dragging' : ''}`}
        onMouseDown={() => setIsDragging(true)}
      />
      <div
        ref={editorHostRef}
        className="split-pane-source"
        style={{ width: `${100 - splitPercent}%` }}
      />
    </div>
  );
}
