import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutModal } from './components/AboutModal';
import { ExternalChangeBanner } from './components/ExternalChangeBanner';
import { OutlineSidebar } from './components/OutlineSidebar';
import { ReaderView } from './components/ReaderView';
import { SearchBar } from './components/SearchBar';
import { SplitEditor } from './components/SplitEditor';
import { TopBar } from './components/TopBar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { WysiwygEditor } from './components/WysiwygEditor';
import { useFileWatcher } from './hooks/useFileWatcher';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useTheme } from './hooks/useTheme';
import { detectInitialLocale, getTranslations } from './i18n';
import { extractHeadings } from './lib/markdown';
import {
  getInitialFile,
  openMarkdownDialog,
  readMarkdownFile,
  saveMarkdownDialog,
  showMainWindow,
  subscribeFileDrop,
  writeMarkdownFile,
} from './lib/tauriApi';
import { ViewMode } from './types';

const DEMO_MARKDOWN_DE = `# Willkommen bei simply-md

Ein schneller, minimalistischer **Markdown-Viewer & Editor** für Windows und Linux.

## Warum simply-md?

- **Blitzschneller Lese-Modus:** Öffne \`.md\`-Dateien direkt per Doppelklick, Drag & Drop oder CLI.
- **Nahtloses Bearbeiten:** Wechsle jederzeit zwischen **Lesen**, **Edit** und **Split-View**.
- **Auto-Reload:** Externe Änderungen (z. B. durch einen Editor oder KI-Agenten) werden sofort erkannt.

### Aufgabenliste

- [x] Lese-Modus mit edler Typografie
- [x] Inhaltsverzeichnis & Suche (\`Strg+F\`)
- [ ] Eigene Markdown-Notizen ausprobieren

### Codebeispiel

\`\`\`typescript
function greet(name: string): string {
  return \`Hallo, \${name}!\`;
}
\`\`\`

### Tabelle

| Modus | Tastenkürzel | Beschreibung |
| :--- | :--- | :--- |
| Lesen | \`Strg+1\` | Fokussiertes Lesen |
| Edit | \`Strg+2\` | Visuelles Bearbeiten |
| Split | \`Strg+3\` | Quelltext & Live-Vorschau |
`;

const DEMO_MARKDOWN_EN = `# Welcome to simply-md

A fast, minimalist **Markdown viewer & editor** for Windows and Linux.

## Why simply-md?

- **Instant Read Mode:** Open \`.md\` files via double-click, drag & drop, or CLI.
- **Seamless Editing:** Switch anytime between **Read**, **Edit**, and **Split View**.
- **Auto-Reload:** External changes are detected automatically without losing unsaved edits.

### Task List

- [x] Clean reading typography
- [x] Outline sidebar & in-file search (\`Ctrl+F\`)
- [ ] Try editing this document

### Code Example

\`\`\`typescript
function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
\`\`\`

### Table

| Mode | Shortcut | Description |
| :--- | :--- | :--- |
| Read | \`Ctrl+1\` | Distraction-free reading |
| Edit | \`Ctrl+2\` | Visual editing |
| Split | \`Ctrl+3\` | Source & live preview |
`;

const OUTLINE_STORAGE_KEY = 'simply-md-outline';

function loadInitialOutline(): boolean {
  try {
    const saved = localStorage.getItem(OUTLINE_STORAGE_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage errors.
  }
  return true;
}

function getBaseName(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export function App() {
  const { themeMode, resolvedTheme, cycleTheme } = useTheme();
  const locale = useMemo(() => detectInitialLocale(), []);
  const t = useMemo(() => getTranslations(locale), [locale]);

  const [filePath, setFilePath] = useState<string | null>(null);
  const [hasDocument, setHasDocument] = useState(false);
  const [content, setContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('read');

  const [showOutline, setShowOutline] = useState<boolean>(loadInitialOutline);
  const [showSearch, setShowSearch] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [totalMatches, setTotalMatches] = useState(0);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  const [hasExternalChange, setHasExternalChange] = useState(false);
  const [autoReloadNotice, setAutoReloadNotice] = useState(false);
  const [isDragHovering, setIsDragHovering] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  const isDirty = hasDocument && content !== savedContent;
  const fileName = filePath ? getBaseName(filePath) : hasDocument ? t.untitled : null;

  const headings = useMemo(() => extractHeadings(content), [content]);

  const loadFileFromPath = useCallback(
    async (path: string, skipDirtyCheck = false) => {
      if (!skipDirtyCheck && isDirty && !window.confirm(t.confirmDiscard)) {
        return;
      }
      try {
        const text = await readMarkdownFile(path);
        setFilePath(path);
        setContent(text);
        setSavedContent(text);
        setHasDocument(true);
        setHasExternalChange(false);
        setViewMode('read');
      } catch (err) {
        window.alert(`${t.errorPrefix} ${String(err)}`);
      }
    },
    [isDirty, t.confirmDiscard, t.errorPrefix]
  );

  // Load CLI-passed initial file once on startup before revealing the window.
  useEffect(() => {
    let active = true;
    const fallbackTimer = window.setTimeout(() => {
      if (active) {
        setIsInitializing(false);
        void showMainWindow();
      }
    }, 800);

    const init = async () => {
      try {
        const initialPath = await getInitialFile();
        if (active && initialPath) {
          const text = await readMarkdownFile(initialPath);
          if (!active) return;
          setFilePath(initialPath);
          setContent(text);
          setSavedContent(text);
          setHasDocument(true);
          setHasExternalChange(false);
          setViewMode('read');
        }
      } catch (err) {
        if (active) {
          window.alert(`${t.errorPrefix} ${String(err)}`);
        }
      } finally {
        window.clearTimeout(fallbackTimer);
        if (active) {
          setIsInitializing(false);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              void showMainWindow();
            });
          });
        }
      }
    };

    void init();

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
    };
    // Run strictly once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to native drag & drop events.
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void subscribeFileDrop(
      (hovering) => setIsDragHovering(hovering),
      (paths) => {
        const firstMd =
          paths.find((p) => /\.(md|markdown|mdx|txt)$/i.test(p)) ?? paths[0];
        if (firstMd) {
          void loadFileFromPath(firstMd);
        }
      }
    ).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, [loadFileFromPath]);

  const handleAutoReload = useCallback(
    async (changedPath: string) => {
      try {
        const updated = await readMarkdownFile(changedPath);
        setContent(updated);
        setSavedContent(updated);
        setHasExternalChange(false);
        setAutoReloadNotice(true);
        setTimeout(() => setAutoReloadNotice(false), 2200);
      } catch (err) {
        console.error('Auto-reload failed:', err);
      }
    },
    []
  );

  useFileWatcher({
    filePath,
    isDirty,
    onAutoReload: handleAutoReload,
    onExternalConflict: () => setHasExternalChange(true),
  });

  const handleOpen = useCallback(async () => {
    if (isDirty && !window.confirm(t.confirmDiscard)) {
      return;
    }
    const selected = await openMarkdownDialog();
    if (selected) {
      await loadFileFromPath(selected, true);
    }
  }, [isDirty, loadFileFromPath, t.confirmDiscard]);

  const handleNew = useCallback(() => {
    if (isDirty && !window.confirm(t.confirmDiscard)) {
      return;
    }
    setFilePath(null);
    setContent('# \n');
    setSavedContent('');
    setHasDocument(true);
    setHasExternalChange(false);
    setViewMode('wysiwyg');
  }, [isDirty, t.confirmDiscard]);

  const handleOpenDemo = useCallback(() => {
    const demoText = locale === 'de' ? DEMO_MARKDOWN_DE : DEMO_MARKDOWN_EN;
    setFilePath(null);
    setContent(demoText);
    setSavedContent(demoText);
    setHasDocument(true);
    setHasExternalChange(false);
    setViewMode('read');
  }, [locale]);

  const handleSave = useCallback(async () => {
    if (!hasDocument) return;
    try {
      let targetPath = filePath;
      if (!targetPath) {
        targetPath = await saveMarkdownDialog(t.untitled);
        if (!targetPath) return;
        setFilePath(targetPath);
      }
      await writeMarkdownFile(targetPath, content);
      setSavedContent(content);
      setHasExternalChange(false);
    } catch (err) {
      window.alert(`${t.errorPrefix} ${String(err)}`);
    }
  }, [content, filePath, hasDocument, t.errorPrefix, t.untitled]);

  const handleToggleOutline = useCallback(() => {
    setShowOutline((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(OUTLINE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  const handleSelectHeading = useCallback(
    (id: string, index: number) => {
      let target: HTMLElement | null = null;

      if (viewMode === 'wysiwyg') {
        const list = document.querySelectorAll<HTMLElement>(
          '.ProseMirror h1, .ProseMirror h2, .ProseMirror h3, .ProseMirror h4'
        );
        target = list[index] ?? null;
      } else {
        target = document.getElementById(id);
        if (!target) {
          const list = document.querySelectorAll<HTMLElement>(
            '.markdown-body h1, .markdown-body h2, .markdown-body h3, .markdown-body h4'
          );
          target = list[index] ?? null;
        }
      }

      if (!target) return;

      const scrollContainer = target.closest<HTMLElement>(
        '.reader-scroll, .split-pane-preview, .wysiwyg-scroll'
      );

      if (scrollContainer) {
        const containerRect = scrollContainer.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const nextTop =
          scrollContainer.scrollTop + (targetRect.top - containerRect.top) - 20;
        scrollContainer.scrollTo({
          top: Math.max(0, nextTop),
          behavior: 'smooth',
        });
      } else {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [viewMode]
  );

  const handleNextMatch = useCallback(() => {
    if (totalMatches === 0) return;
    setActiveMatchIndex((prev) => (prev + 1) % totalMatches);
  }, [totalMatches]);

  const handlePrevMatch = useCallback(() => {
    if (totalMatches === 0) return;
    setActiveMatchIndex((prev) => (prev - 1 + totalMatches) % totalMatches);
  }, [totalMatches]);

  const handleSearchQueryChange = useCallback((value: string) => {
    setSearchQuery(value);
    setActiveMatchIndex(0);
  }, []);

  useKeyboardShortcuts({
    onOpen: () => void handleOpen(),
    onNew: handleNew,
    onSave: () => void handleSave(),
    onSearch: () => {
      if (hasDocument) setShowSearch(true);
    },
    onToggleOutline: () => {
      if (hasDocument) handleToggleOutline();
    },
    onChangeMode: (mode) => {
      if (hasDocument) setViewMode(mode);
    },
    onEscape: () => {
      if (showSearch) {
        setShowSearch(false);
        setSearchQuery('');
      }
    },
  });

  // Update window title with active file name.
  useEffect(() => {
    if (!hasDocument) {
      document.title = 'simply-md';
    } else {
      document.title = `${isDirty ? '● ' : ''}${fileName ?? t.untitled} — simply-md`;
    }
  }, [fileName, hasDocument, isDirty, t.untitled]);

  return (
    <div className="app-shell">
      <TopBar
        t={t}
        fileName={fileName}
        hasDocument={hasDocument}
        isDirty={isDirty}
        autoReloadNotice={autoReloadNotice}
        viewMode={viewMode}
        showOutline={showOutline}
        showSearch={showSearch}
        themeMode={themeMode}
        onOpen={() => void handleOpen()}
        onNew={handleNew}
        onSave={() => void handleSave()}
        onChangeMode={setViewMode}
        onToggleOutline={handleToggleOutline}
        onToggleSearch={() => setShowSearch((prev) => !prev)}
        onCycleTheme={cycleTheme}
        onOpenAbout={() => setShowAbout(true)}
      />

      {hasExternalChange && filePath && (
        <ExternalChangeBanner
          t={t}
          onReload={() => void loadFileFromPath(filePath, true)}
          onDismiss={() => setHasExternalChange(false)}
        />
      )}

      {isInitializing ? null : !hasDocument ? (
        <WelcomeScreen
          t={t}
          onOpen={() => void handleOpen()}
          onNew={handleNew}
          onOpenDemo={handleOpenDemo}
        />
      ) : (
        <main className="workspace">
          {showOutline && (
            <OutlineSidebar
              t={t}
              headings={headings}
              onSelectHeading={handleSelectHeading}
            />
          )}

          <div className="content-area">
            {showSearch && viewMode !== 'wysiwyg' && (
              <SearchBar
                t={t}
                query={searchQuery}
                totalMatches={totalMatches}
                activeMatch={activeMatchIndex}
                onChangeQuery={handleSearchQueryChange}
                onNext={handleNextMatch}
                onPrev={handlePrevMatch}
                onClose={() => {
                  setShowSearch(false);
                  setSearchQuery('');
                }}
              />
            )}

            {viewMode === 'read' && (
              <ReaderView
                t={t}
                markdown={content}
                searchQuery={searchQuery}
                activeMatchIndex={activeMatchIndex}
                onMatchCountChange={setTotalMatches}
              />
            )}

            {viewMode === 'wysiwyg' && (
              <WysiwygEditor t={t} markdown={content} onChange={setContent} />
            )}

            {viewMode === 'split' && (
              <SplitEditor
                t={t}
                markdown={content}
                resolvedTheme={resolvedTheme}
                searchQuery={searchQuery}
                activeMatchIndex={activeMatchIndex}
                onMatchCountChange={setTotalMatches}
                onChange={setContent}
              />
            )}
          </div>
        </main>
      )}

      {isDragHovering && (
        <div className="drag-overlay">{t.welcome.dropHint}</div>
      )}

      {showAbout && <AboutModal t={t} onClose={() => setShowAbout(false)} />}
    </div>
  );
}
