import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AboutModal } from './components/AboutModal';
import { ExternalChangeBanner } from './components/ExternalChangeBanner';
import { OutlineSidebar } from './components/OutlineSidebar';
import { ReaderView } from './components/ReaderView';
import { SearchBar } from './components/SearchBar';
import { SplitEditor } from './components/SplitEditor';
import { TabBar } from './components/TabBar';
import { TopBar } from './components/TopBar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { WysiwygEditor } from './components/WysiwygEditor';
import { useActiveHeading } from './hooks/useActiveHeading';
import { useFileWatcher } from './hooks/useFileWatcher';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useTheme } from './hooks/useTheme';
import { detectInitialLocale, getTranslations } from './i18n';
import { extractHeadings } from './lib/markdown';
import { getBaseName, normalizePathKey } from './lib/pathUtils';
import {
  getInitialFile,
  openMarkdownDialog,
  readMarkdownFile,
  saveMarkdownDialog,
  showMainWindow,
  subscribeFileDrop,
  subscribeOpenFile,
  writeMarkdownFile,
} from './lib/tauriApi';
import { DocumentTab, ViewMode } from './types';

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

function createTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function App() {
  const { themeMode, resolvedTheme, cycleTheme } = useTheme();
  const locale = useMemo(() => detectInitialLocale(), []);
  const t = useMemo(() => getTranslations(locale), [locale]);

  const [tabs, setTabs] = useState<DocumentTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const tabsRef = useRef<DocumentTab[]>(tabs);
  tabsRef.current = tabs;

  const [showOutline, setShowOutline] = useState<boolean>(loadInitialOutline);
  const [showSearch, setShowSearch] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [totalMatches, setTotalMatches] = useState(0);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  const [autoReloadNotice, setAutoReloadNotice] = useState(false);
  const [isDragHovering, setIsDragHovering] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  const activeTab = useMemo(
    () => tabs.find((tab) => tab.id === activeTabId) ?? null,
    [tabs, activeTabId]
  );

  const hasDocument = activeTab !== null;
  const content = activeTab?.content ?? '';
  const isDirty = activeTab ? activeTab.content !== activeTab.savedContent : false;
  const filePath = activeTab?.filePath ?? null;
  const fileName = activeTab
    ? activeTab.filePath
      ? getBaseName(activeTab.filePath)
      : t.untitled
    : null;
  const viewMode = activeTab?.viewMode ?? 'read';

  const headings = useMemo(() => extractHeadings(content), [content]);

  const { activeHeadingIndex, selectHeadingIndex } = useActiveHeading({
    activeTabId,
    viewMode,
    content,
    headingsCount: headings.length,
    enabled: showOutline && hasDocument,
  });

  const openFileInTab = useCallback(
    async (path: string) => {
      const targetKey = normalizePathKey(path);
      const existing = tabsRef.current.find(
        (tab) => tab.filePath && normalizePathKey(tab.filePath) === targetKey
      );
      if (existing) {
        setActiveTabId(existing.id);
        return;
      }

      try {
        const text = await readMarkdownFile(path);
        const newTab: DocumentTab = {
          id: createTabId(),
          filePath: path,
          content: text,
          savedContent: text,
          viewMode: 'read',
          hasExternalChange: false,
        };
        setTabs((prev) => {
          const again = prev.find(
            (tab) => tab.filePath && normalizePathKey(tab.filePath) === targetKey
          );
          if (again) {
            setActiveTabId(again.id);
            return prev;
          }
          setActiveTabId(newTab.id);
          return [...prev, newTab];
        });
      } catch (err) {
        window.alert(`${t.errorPrefix} ${String(err)}`);
      }
    },
    [t.errorPrefix]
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
          await openFileInTab(initialPath);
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

  // Listen for files opened from secondary instances (single-instance mode).
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void subscribeOpenFile((path) => {
      void openFileInTab(path);
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, [openFileInTab]);

  // Subscribe to native drag & drop events (supports multiple files as tabs).
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void subscribeFileDrop(
      (hovering) => setIsDragHovering(hovering),
      (paths) => {
        const mdPaths = paths.filter((p) => /\.(md|markdown|mdx|txt)$/i.test(p));
        const toOpen = mdPaths.length > 0 ? mdPaths : paths;
        toOpen.forEach((p) => {
          void openFileInTab(p);
        });
      }
    ).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, [openFileInTab]);

  const handleAutoReload = useCallback(async (changedPath: string) => {
    try {
      const updated = await readMarkdownFile(changedPath);
      const changedKey = normalizePathKey(changedPath);
      setTabs((prev) =>
        prev.map((tab) =>
          tab.filePath && normalizePathKey(tab.filePath) === changedKey
            ? {
                ...tab,
                content: updated,
                savedContent: updated,
                hasExternalChange: false,
              }
            : tab
        )
      );
      setAutoReloadNotice(true);
      setTimeout(() => setAutoReloadNotice(false), 2200);
    } catch (err) {
      console.error('Auto-reload failed:', err);
    }
  }, []);

  const handleExternalConflict = useCallback(() => {
    if (!activeTabId) return;
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTabId ? { ...tab, hasExternalChange: true } : tab
      )
    );
  }, [activeTabId]);

  useFileWatcher({
    filePath,
    isDirty,
    onAutoReload: handleAutoReload,
    onExternalConflict: handleExternalConflict,
  });

  const handleOpen = useCallback(async () => {
    const selected = await openMarkdownDialog();
    if (selected) {
      await openFileInTab(selected);
    }
  }, [openFileInTab]);

  const handleNew = useCallback(() => {
    const newTab: DocumentTab = {
      id: createTabId(),
      filePath: null,
      content: '# \n',
      savedContent: '',
      viewMode: 'wysiwyg',
      hasExternalChange: false,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  }, []);

  const handleOpenDemo = useCallback(() => {
    const demoText = locale === 'de' ? DEMO_MARKDOWN_DE : DEMO_MARKDOWN_EN;
    const demoTab: DocumentTab = {
      id: createTabId(),
      filePath: null,
      content: demoText,
      savedContent: demoText,
      viewMode: 'read',
      hasExternalChange: false,
    };
    setTabs((prev) => [...prev, demoTab]);
    setActiveTabId(demoTab.id);
  }, [locale]);

  const handleSave = useCallback(async () => {
    if (!activeTab) return;
    try {
      let targetPath = activeTab.filePath;
      if (!targetPath) {
        targetPath = await saveMarkdownDialog(t.untitled);
        if (!targetPath) return;
      }
      await writeMarkdownFile(targetPath, activeTab.content);
      const savedTabId = activeTab.id;
      const savedText = activeTab.content;
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === savedTabId
            ? {
                ...tab,
                filePath: targetPath,
                savedContent: savedText,
                hasExternalChange: false,
              }
            : tab
        )
      );
    } catch (err) {
      window.alert(`${t.errorPrefix} ${String(err)}`);
    }
  }, [activeTab, t.errorPrefix, t.untitled]);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      const target = tabsRef.current.find((tab) => tab.id === tabId);
      if (!target) return;

      const targetDirty = target.content !== target.savedContent;
      if (targetDirty && !window.confirm(t.confirmDiscard)) {
        return;
      }

      setTabs((prev) => {
        const idx = prev.findIndex((tab) => tab.id === tabId);
        if (idx === -1) return prev;
        const nextTabs = prev.filter((tab) => tab.id !== tabId);

        if (activeTabId === tabId) {
          if (nextTabs.length === 0) {
            setActiveTabId(null);
          } else {
            const fallbackIdx = Math.min(idx, nextTabs.length - 1);
            setActiveTabId(nextTabs[fallbackIdx].id);
          }
        }
        return nextTabs;
      });
    },
    [activeTabId, t.confirmDiscard]
  );

  const handleCycleTab = useCallback(
    (direction: 1 | -1) => {
      if (tabsRef.current.length <= 1 || !activeTabId) return;
      const currentIdx = tabsRef.current.findIndex((tab) => tab.id === activeTabId);
      if (currentIdx === -1) return;
      const nextIdx =
        (currentIdx + direction + tabsRef.current.length) % tabsRef.current.length;
      setActiveTabId(tabsRef.current[nextIdx].id);
    },
    [activeTabId]
  );

  const handleContentChange = useCallback(
    (nextMarkdown: string) => {
      if (!activeTabId) return;
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTabId ? { ...tab, content: nextMarkdown } : tab
        )
      );
    },
    [activeTabId]
  );

  const handleViewModeChange = useCallback(
    (mode: ViewMode) => {
      if (!activeTabId) return;
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTabId ? { ...tab, viewMode: mode } : tab
        )
      );
    },
    [activeTabId]
  );

  const handleReloadActiveTab = useCallback(async () => {
    if (!activeTab || !activeTab.filePath) return;
    try {
      const text = await readMarkdownFile(activeTab.filePath);
      const targetId = activeTab.id;
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === targetId
            ? {
                ...tab,
                content: text,
                savedContent: text,
                hasExternalChange: false,
              }
            : tab
        )
      );
    } catch (err) {
      window.alert(`${t.errorPrefix} ${String(err)}`);
    }
  }, [activeTab, t.errorPrefix]);

  const handleDismissExternalChange = useCallback(() => {
    if (!activeTabId) return;
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTabId ? { ...tab, hasExternalChange: false } : tab
      )
    );
  }, [activeTabId]);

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
      selectHeadingIndex(index);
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
    [selectHeadingIndex, viewMode]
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
    onCloseTab: () => {
      if (activeTabId) handleCloseTab(activeTabId);
    },
    onNextTab: () => handleCycleTab(1),
    onPrevTab: () => handleCycleTab(-1),
    onSearch: () => {
      if (hasDocument) setShowSearch(true);
    },
    onToggleOutline: () => {
      if (hasDocument) handleToggleOutline();
    },
    onChangeMode: (mode) => {
      if (hasDocument) handleViewModeChange(mode);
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
        onChangeMode={handleViewModeChange}
        onToggleOutline={handleToggleOutline}
        onToggleSearch={() => setShowSearch((prev) => !prev)}
        onCycleTheme={cycleTheme}
        onOpenAbout={() => setShowAbout(true)}
      />

      <TabBar
        t={t}
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={setActiveTabId}
        onCloseTab={handleCloseTab}
        onNewTab={handleNew}
      />

      {activeTab?.hasExternalChange && activeTab.filePath && (
        <ExternalChangeBanner
          t={t}
          onReload={() => void handleReloadActiveTab()}
          onDismiss={handleDismissExternalChange}
        />
      )}

      {isInitializing ? null : !activeTab ? (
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
              activeIndex={activeHeadingIndex}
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
              <WysiwygEditor
                key={activeTab.id}
                t={t}
                markdown={content}
                onChange={handleContentChange}
              />
            )}

            {viewMode === 'split' && (
              <SplitEditor
                key={activeTab.id}
                t={t}
                markdown={content}
                resolvedTheme={resolvedTheme}
                searchQuery={searchQuery}
                activeMatchIndex={activeMatchIndex}
                onMatchCountChange={setTotalMatches}
                onChange={handleContentChange}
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
