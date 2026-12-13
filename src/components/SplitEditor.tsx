import { useEffect, useRef, useState } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown as markdownLang } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { Translations } from '../i18n';
import { ReaderView } from './ReaderView';

interface SplitEditorProps {
  t: Translations;
  markdown: string;
  resolvedTheme: 'light' | 'dark';
  searchQuery: string;
  activeMatchIndex: number;
  onMatchCountChange: (count: number) => void;
  onChange: (nextMarkdown: string) => void;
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

export function SplitEditor({
  t,
  markdown,
  resolvedTheme,
  searchQuery,
  activeMatchIndex,
  onMatchCountChange,
  onChange,
}: SplitEditorProps) {
  const editorHostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isInternalChangeRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [splitPercent, setSplitPercent] = useState(50);
  const [isDragging, setIsDragging] = useState(false);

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
          backgroundColor: 'var(--bg-elevated)',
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
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        markdownLang({ codeLanguages: languages }),
        syntaxHighlighting(markdownHighlightStyle),
        EditorView.lineWrapping,
        theme,
        EditorView.updateListener.of((update) => {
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

    return () => {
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
        ref={editorHostRef}
        className="split-pane-source"
        style={{ width: `${splitPercent}%` }}
      />
      <div
        className={`split-divider ${isDragging ? 'dragging' : ''}`}
        onMouseDown={() => setIsDragging(true)}
      />
      <div
        style={{
          width: `${100 - splitPercent}%`,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
        }}
      >
        <ReaderView
          t={t}
          markdown={markdown}
          searchQuery={searchQuery}
          activeMatchIndex={activeMatchIndex}
          onMatchCountChange={onMatchCountChange}
          compact
        />
      </div>
    </div>
  );
}
