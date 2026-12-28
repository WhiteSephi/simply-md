import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutModal } from './components/AboutModal';
import { ExternalChangeBanner } from './components/ExternalChangeBanner';
import { OutlineSidebar } from './components/OutlineSidebar';
import { ReaderView } from './components/ReaderView';
import { SearchBar } from './components/SearchBar';
import { SplitEditor } from './components/SplitEditor';
import { StatusBar } from './components/StatusBar';
import { TabBar } from './components/TabBar';
import { TopBar } from './components/TopBar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { WysiwygEditor } from './components/WysiwygEditor';
import { useActiveHeading } from './hooks/useActiveHeading';
import { useDocumentTabs } from './hooks/useDocumentTabs';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useTheme } from './hooks/useTheme';
import { useZoom } from './hooks/useZoom';
import { detectInitialLocale, getTranslations } from './i18n';
import { extractHeadings } from './lib/markdown';
import { getAppInfo, revealInFileManager } from './lib/tauriApi';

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

export function App() {
  const { themeMode, resolvedTheme, cycleTheme } = useTheme();
  const { zoom, zoomIn, zoomOut, resetZoom } = useZoom();
  const locale = useMemo(() => detectInitialLocale(), []);
  const t = useMemo(() => getTranslations(locale), [locale]);

  const {
    tabs,
    activeTabId,
    activeTab,
    hasDocument,
    content,
    isDirty,
    fileName,
    viewMode,
    autoReloadNotice,
    isDragHovering,
    isInitializing,
    pendingAnchor,
    setActiveTabId,
    clearPendingAnchor,
    handleOpen,
    handleNew,
    handleOpenDemo,
    handleSave,
    handleCloseTab,
    handleCloseOtherTabs,
    handleCycleTab,
    handleContentChange,
    handleToggleTask,
    handleViewModeChange,
    handleReloadActiveTab,
    handleDismissExternalChange,
    handleOpenLink,
  } = useDocumentTabs({ locale, t });

  const [showOutline, setShowOutline] = useState<boolean>(loadInitialOutline);
  const [showSearch, setShowSearch] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [customTitlebar, setCustomTitlebar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [totalMatches, setTotalMatches] = useState(0);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  useEffect(() => {
    let active = true;
    void getAppInfo().then((info) => {
      if (active) setCustomTitlebar(info.custom_titlebar);
    });
    return () => {
      active = false;
    };
  }, []);

  const headings = useMemo(() => extractHeadings(content), [content]);

  const { activeHeadingIndex, selectHeadingIndex } = useActiveHeading({
    activeTabId,
    viewMode,
    content,
    headingsCount: headings.length,
    enabled: showOutline && hasDocument,
  });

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
    onReload: () => {
      if (!activeTab?.filePath) return;
      if (isDirty && !window.confirm(t.confirmDiscard)) {
        return;
      }
      void handleReloadActiveTab(true);
    },
    onZoomIn: zoomIn,
    onZoomOut: zoomOut,
    onZoomReset: resetZoom,
    onEscape: () => {
      if (showSearch) {
        setShowSearch(false);
        setSearchQuery('');
      }
    },
  });

  useEffect(() => {
    if (!hasDocument) {
      document.title = 'simply-md';
    } else {
      document.title = `${isDirty ? '● ' : ''}${fileName ?? t.untitled} — simply-md`;
    }
  }, [fileName, hasDocument, isDirty, t.untitled]);

  const handleRevealPath = useCallback(
    (path: string) => {
      void revealInFileManager(path).catch((err) => {
        window.alert(`${t.errorPrefix} ${String(err)}`);
      });
    },
    [t.errorPrefix]
  );

  const pendingAnchorId =
    pendingAnchor && activeTab && pendingAnchor.tabId === activeTab.id
      ? pendingAnchor.anchorId
      : null;

  return (
    <div className={`app-shell${customTitlebar ? ' custom-titlebar' : ''}`}>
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
        customTitlebar={customTitlebar}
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
        onCloseOtherTabs={handleCloseOtherTabs}
        onRevealInFileManager={handleRevealPath}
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
                filePath={activeTab.filePath}
                searchQuery={searchQuery}
                activeMatchIndex={activeMatchIndex}
                onMatchCountChange={setTotalMatches}
                onOpenLink={(href) => void handleOpenLink(href)}
                onToggleTask={handleToggleTask}
                pendingAnchorId={pendingAnchorId}
                onPendingAnchorHandled={clearPendingAnchor}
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
                filePath={activeTab.filePath}
                resolvedTheme={resolvedTheme}
                searchQuery={searchQuery}
                activeMatchIndex={activeMatchIndex}
                onMatchCountChange={setTotalMatches}
                onChange={handleContentChange}
                onOpenLink={(href) => void handleOpenLink(href)}
                onToggleTask={handleToggleTask}
                pendingAnchorId={pendingAnchorId}
                onPendingAnchorHandled={clearPendingAnchor}
              />
            )}
          </div>
        </main>
      )}

      {!isInitializing && activeTab && (
        <StatusBar
          t={t}
          filePath={activeTab.filePath}
          content={content}
          zoom={zoom}
          onResetZoom={resetZoom}
          onRevealInFileManager={handleRevealPath}
        />
      )}

      {isDragHovering && (
        <div className="drag-overlay">{t.welcome.dropHint}</div>
      )}

      {showAbout && <AboutModal t={t} onClose={() => setShowAbout(false)} />}
    </div>
  );
}
