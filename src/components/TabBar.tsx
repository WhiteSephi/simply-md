import { Plus, X } from 'lucide-react';
import { Translations } from '../i18n';
import { DocumentTab } from '../types';

interface TabBarProps {
  t: Translations;
  tabs: DocumentTab[];
  activeTabId: string | null;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
}

function getBaseName(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export function TabBar({
  t,
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
}: TabBarProps) {
  if (tabs.length === 0) {
    return null;
  }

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
    </div>
  );
}
