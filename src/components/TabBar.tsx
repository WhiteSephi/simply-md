import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Translations } from '../i18n';
import { getBaseName } from '../lib/pathUtils';
import { DocumentTab } from '../types';

interface TabBarProps {
  t: Translations;
  tabs: DocumentTab[];
  activeTabId: string | null;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onCloseOtherTabs?: (tabId: string) => void;
  onRevealInFileManager?: (path: string) => void;
  onNewTab: () => void;
}

interface ContextMenuState {
  tabId: string;
  x: number;
  y: number;
}

export function TabBar({
  t,
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onCloseOtherTabs,
  onRevealInFileManager,
  onNewTab,
}: TabBarProps) {
  const [menu, setMenu] = useState<ContextMenuState | null>(null);

  useEffect(() => {
    if (!menu) return;
    const handleDismiss = () => setMenu(null);
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null);
    };
    window.addEventListener('click', handleDismiss);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', handleDismiss);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menu]);

  if (tabs.length === 0) {
    return null;
  }

  const menuTab = menu ? tabs.find((tab) => tab.id === menu.tabId) ?? null : null;

  return (
    <div className="tabbar" role="tablist">
      <div className="tab-list">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const isDirty = tab.content !== tab.savedContent;
          const label = tab.filePath ? getBaseName(tab.filePath) : t.untitled;

          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              className={`tab-item ${isActive ? 'active' : ''}`}
              title={tab.filePath ?? t.untitled}
              onClick={() => onSelectTab(tab.id)}
              onContextMenu={(event) => {
                event.preventDefault();
                setMenu({ tabId: tab.id, x: event.clientX, y: event.clientY });
              }}
              onMouseDown={(event) => {
                if (event.button === 1) {
                  event.preventDefault();
                  onCloseTab(tab.id);
                }
              }}
            >
              {isDirty && <span className="dirty-dot" title={t.unsavedChanges} />}
              <span className="tab-label">{label}</span>
              <button
                type="button"
                className="tab-close"
                title={t.tabs.close}
                aria-label={t.tabs.close}
                onClick={(event) => {
                  event.stopPropagation();
                  onCloseTab(tab.id);
                }}
              >
                <X size={13} />
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="tab-add-btn"
        onClick={onNewTab}
        title={t.tabs.newTab}
        aria-label={t.tabs.newTab}
      >
        <Plus size={15} />
      </button>

      {menu && menuTab && (
        <div
          className="tab-context-menu"
          role="menu"
          style={{ left: menu.x, top: menu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          {menuTab.filePath && onRevealInFileManager && (
            <button
              type="button"
              className="tab-context-item"
              role="menuitem"
              onClick={() => {
                if (menuTab.filePath) onRevealInFileManager(menuTab.filePath);
                setMenu(null);
              }}
            >
              {t.tabs.revealInExplorer}
            </button>
          )}
          {menuTab.filePath && (
            <button
              type="button"
              className="tab-context-item"
              role="menuitem"
              onClick={() => {
                if (menuTab.filePath) {
                  void navigator.clipboard.writeText(menuTab.filePath);
                }
                setMenu(null);
              }}
            >
              {t.tabs.copyPath}
            </button>
          )}
          {tabs.length > 1 && onCloseOtherTabs && (
            <button
              type="button"
              className="tab-context-item"
              role="menuitem"
              onClick={() => {
                onCloseOtherTabs(menuTab.id);
                setMenu(null);
              }}
            >
              {t.tabs.closeOthers}
            </button>
          )}
          <button
            type="button"
            className="tab-context-item"
            role="menuitem"
            onClick={() => {
              onCloseTab(menuTab.id);
              setMenu(null);
            }}
          >
            {t.tabs.close}
          </button>
        </div>
      )}
    </div>
  );
}
