import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Translations } from '../i18n';
import { getDemoMarkdown } from '../lib/demoContent';
import { toggleTaskCheckbox } from '../lib/markdownTasks';
import { getBaseName, normalizePathKey, resolveLinkTarget } from '../lib/pathUtils';
import {
  getInitialFile,
  openExternalUrl,
  openLocalFile,
  openMarkdownDialog,
  readMarkdownFile,
  saveMarkdownDialog,
  showMainWindow,
  subscribeFileDrop,
  subscribeOpenFile,
  writeMarkdownFile,
} from '../lib/tauriApi';
import { DocumentTab, Locale, ViewMode } from '../types';
import { useFileWatcher } from './useFileWatcher';

interface UseDocumentTabsOptions {
  locale: Locale;
  t: Translations;
}

function createTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useDocumentTabs({ locale, t }: UseDocumentTabsOptions) {
  const [tabs, setTabs] = useState<DocumentTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const tabsRef = useRef<DocumentTab[]>(tabs);
  tabsRef.current = tabs;

  const [autoReloadNotice, setAutoReloadNotice] = useState(false);
  const autoReloadTimerRef = useRef<number | null>(null);
  const [isDragHovering, setIsDragHovering] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [pendingAnchor, setPendingAnchor] = useState<{
    tabId: string;
    anchorId: string;
  } | null>(null);

  const showAutoReloadNotice = useCallback(() => {
    if (autoReloadTimerRef.current !== null) {
      window.clearTimeout(autoReloadTimerRef.current);
    }
    setAutoReloadNotice(true);
    autoReloadTimerRef.current = window.setTimeout(() => {
      setAutoReloadNotice(false);
      autoReloadTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (autoReloadTimerRef.current !== null) {
        window.clearTimeout(autoReloadTimerRef.current);
      }
    };
  }, []);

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
  const viewMode: ViewMode = activeTab?.viewMode ?? 'read';

  const openFileInTab = useCallback(
    async (path: string): Promise<string | null> => {
      const targetKey = normalizePathKey(path);
      const existing = tabsRef.current.find(
        (tab) => tab.filePath && normalizePathKey(tab.filePath) === targetKey
      );
      if (existing) {
        setActiveTabId(existing.id);
        return existing.id;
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
        let resolvedTabId = newTab.id;
        setTabs((prev) => {
          const again = prev.find(
            (tab) => tab.filePath && normalizePathKey(tab.filePath) === targetKey
          );
          if (again) {
            resolvedTabId = again.id;
            setActiveTabId(again.id);
            return prev;
          }
          setActiveTabId(newTab.id);
          return [...prev, newTab];
        });
        return resolvedTabId;
      } catch (err) {
        window.alert(`${t.errorPrefix} ${String(err)}`);
        return null;
      }
    },
    [t.errorPrefix]
  );

  // Load CLI-passed initial file once on startup before revealing the window.
  useEffect(() => {
    let active = true;
    let windowShown = false;
    let revealFallbackTimer: number | undefined;

    const revealWindow = () => {
      if (!active || windowShown) return;
      windowShown = true;
      window.clearTimeout(fallbackTimer);
      if (revealFallbackTimer !== undefined) {
        window.clearTimeout(revealFallbackTimer);
      }
      void showMainWindow();
    };

    const fallbackTimer = window.setTimeout(() => {
      if (active) {
        setIsInitializing(false);
        revealWindow();
      }
    }, 800);

    const init = async () => {
      try {
        const initialPath = await getInitialFile();
        if (active && initialPath) {
          await openFileInTab(initialPath);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
          revealFallbackTimer = window.setTimeout(revealWindow, 120);
          requestAnimationFrame(() => {
            requestAnimationFrame(revealWindow);
          });
        }
      }
    };

    void init();

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
      if (revealFallbackTimer !== undefined) {
        window.clearTimeout(revealFallbackTimer);
      }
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

  const syncTabWithDisk = useCallback(
    async (targetPath: string) => {
      const targetKey = normalizePathKey(targetPath);
      const targetTab = tabsRef.current.find(
        (tab) => tab.filePath && normalizePathKey(tab.filePath) === targetKey
      );
      if (!targetTab) return;

      try {
        const updated = await readMarkdownFile(targetPath);
        const current = tabsRef.current.find(
          (tab) => tab.filePath && normalizePathKey(tab.filePath) === targetKey
        );
        if (!current || updated === current.savedContent) {
          return;
        }

        const currentDirty = current.content !== current.savedContent;
        if (currentDirty) {
          if (current.hasExternalChange) {
            return;
          }
          setTabs((prev) =>
            prev.map((tab) =>
              tab.id === current.id ? { ...tab, hasExternalChange: true } : tab
            )
          );
          return;
        }

        setTabs((prev) =>
          prev.map((tab) =>
            tab.id === current.id && tab.content === tab.savedContent && updated !== tab.savedContent
              ? {
                  ...tab,
                  content: updated,
                  savedContent: updated,
                  hasExternalChange: false,
                }
              : tab
          )
        );
        showAutoReloadNotice();
      } catch (err) {
        console.error('Disk sync check failed:', err);
      }
    },
    [showAutoReloadNotice]
  );

  const handleAutoReload = useCallback(
    async (changedPath: string) => {
      await syncTabWithDisk(changedPath);
    },
    [syncTabWithDisk]
  );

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
    onSyncCheck: syncTabWithDisk,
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
    const demoText = getDemoMarkdown(locale);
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

  const handleReloadActiveTab = useCallback(
    async (showNotice = false) => {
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
        if (showNotice) {
          showAutoReloadNotice();
        }
      } catch (err) {
        window.alert(`${t.errorPrefix} ${String(err)}`);
      }
    },
    [activeTab, showAutoReloadNotice, t.errorPrefix]
  );

  const handleDismissExternalChange = useCallback(() => {
    if (!activeTabId) return;
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTabId ? { ...tab, hasExternalChange: false } : tab
      )
    );
  }, [activeTabId]);

  const clearPendingAnchor = useCallback(() => {
    setPendingAnchor(null);
  }, []);

  const handleCloseOtherTabs = useCallback(
    (keepTabId: string) => {
      const hasOtherDirty = tabsRef.current.some(
        (tab) => tab.id !== keepTabId && tab.content !== tab.savedContent
      );
      if (hasOtherDirty && !window.confirm(t.confirmDiscard)) {
        return;
      }
      setTabs((prev) => prev.filter((tab) => tab.id === keepTabId));
      setActiveTabId(keepTabId);
    },
    [t.confirmDiscard]
  );

  const handleToggleTask = useCallback(
    (checkboxIndex: number) => {
      if (!activeTabId) return;
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== activeTabId) return tab;
          const nextContent = toggleTaskCheckbox(tab.content, checkboxIndex);
          return nextContent === tab.content ? tab : { ...tab, content: nextContent };
        })
      );
    },
    [activeTabId]
  );

  const handleOpenLink = useCallback(
    async (rawHref: string) => {
      const target = resolveLinkTarget(activeTab?.filePath ?? null, rawHref);
      try {
        if (target.kind === 'markdown') {
          const tabId = await openFileInTab(target.path);
          if (tabId && target.fragment) {
            setPendingAnchor({ tabId, anchorId: target.fragment });
          }
        } else if (target.kind === 'file') {
          await openLocalFile(target.path);
        } else if (target.kind === 'external') {
          await openExternalUrl(target.url);
        } else if (target.kind === 'unresolved') {
          window.alert(`${t.errorPrefix} ${t.linkResolveError}`);
        }
      } catch (err) {
        window.alert(`${t.errorPrefix} ${String(err)}`);
      }
    },
    [activeTab?.filePath, openFileInTab, t.errorPrefix, t.linkResolveError]
  );

  return {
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
  };
}
