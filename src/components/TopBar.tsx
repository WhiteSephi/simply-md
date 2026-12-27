import {
  BookOpen,
  Columns2,
  FilePlus2,
  FolderOpen,
  Info,
  ListTree,
  Minus,
  Monitor,
  Moon,
  PenLine,
  Save,
  Search,
  Square,
  Sun,
  X,
} from 'lucide-react';
import type { MouseEvent } from 'react';
import { Translations } from '../i18n';
import {
  windowClose,
  windowMinimize,
  windowStartDragging,
  windowToggleMaximize,
} from '../lib/tauriApi';
import { ThemeMode, ViewMode } from '../types';

interface TopBarProps {
  t: Translations;
  fileName: string | null;
  hasDocument: boolean;
  isDirty: boolean;
  autoReloadNotice: boolean;
  viewMode: ViewMode;
  showOutline: boolean;
  showSearch: boolean;
  themeMode: ThemeMode;
  customTitlebar?: boolean;
  onOpen: () => void;
  onNew: () => void;
  onSave: () => void;
  onChangeMode: (mode: ViewMode) => void;
  onToggleOutline: () => void;
  onToggleSearch: () => void;
  onCycleTheme: () => void;
  onOpenAbout: () => void;
}

export function TopBar({
  t,
  fileName,
  hasDocument,
  isDirty,
  autoReloadNotice,
  viewMode,
  showOutline,
  showSearch,
  themeMode,
  customTitlebar = false,
  onOpen,
  onNew,
  onSave,
  onChangeMode,
  onToggleOutline,
  onToggleSearch,
  onCycleTheme,
  onOpenAbout,
}: TopBarProps) {
  const ThemeIcon = themeMode === 'light' ? Sun : themeMode === 'dark' ? Moon : Monitor;

  const handleHeaderMouseDown = (event: MouseEvent<HTMLElement>) => {
    if (!customTitlebar || event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, input, a, [role="tab"]')) return;
    if (event.detail === 2) {
      void windowToggleMaximize();
    } else {
      void windowStartDragging();
    }
  };

  return (
    <header className="topbar" onMouseDown={handleHeaderMouseDown}>
      <div className="topbar-left">
        <button className="icon-btn" onClick={onOpen} title={t.tooltips.open}>
          <FolderOpen size={15} />
          <span>{t.openFile}</span>
        </button>
        <button className="icon-btn" onClick={onNew} title={t.tooltips.newFile}>
          <FilePlus2 size={15} />
        </button>

        {hasDocument && (
          <div className="file-title" title={fileName ?? t.untitled}>
            {isDirty && <span className="dirty-dot" title={t.unsavedChanges} />}
            <span>{fileName ?? t.untitled}</span>
            {autoReloadNotice && <span className="reload-pill">{t.externalChange.autoReloaded}</span>}
          </div>
        )}
      </div>

      {hasDocument && (
        <div className="topbar-center">
          <div className="segmented-control" role="tablist">
            <button
              className={`segmented-btn ${viewMode === 'read' ? 'active' : ''}`}
              onClick={() => onChangeMode('read')}
              title={t.tooltips.readMode}
              role="tab"
              aria-selected={viewMode === 'read'}
            >
              <BookOpen size={14} />
              <span>{t.modes.read}</span>
            </button>
            <button
              className={`segmented-btn ${viewMode === 'wysiwyg' ? 'active' : ''}`}
              onClick={() => onChangeMode('wysiwyg')}
              title={t.tooltips.wysiwygMode}
              role="tab"
              aria-selected={viewMode === 'wysiwyg'}
            >
              <PenLine size={14} />
              <span>{t.modes.wysiwyg}</span>
            </button>
            <button
              className={`segmented-btn ${viewMode === 'split' ? 'active' : ''}`}
              onClick={() => onChangeMode('split')}
              title={t.tooltips.splitMode}
              role="tab"
              aria-selected={viewMode === 'split'}
            >
              <Columns2 size={14} />
              <span>{t.modes.split}</span>
            </button>
          </div>
        </div>
      )}

      <div className="topbar-right">
        {hasDocument && (
          <>
            <button
              className={`icon-btn ${isDirty ? 'primary' : ''}`}
              onClick={onSave}
              disabled={!isDirty && Boolean(fileName)}
              title={t.tooltips.save}
            >
              <Save size={15} />
              {isDirty && <span>{t.save}</span>}
            </button>
            <button
              className={`icon-btn ${showOutline ? 'active' : ''}`}
              onClick={onToggleOutline}
              title={t.tooltips.outline}
            >
              <ListTree size={15} />
            </button>
            <button
              className={`icon-btn ${showSearch ? 'active' : ''}`}
              onClick={onToggleSearch}
              title={t.tooltips.search}
            >
              <Search size={15} />
            </button>
          </>
        )}

        <button
          className="icon-btn"
          onClick={onCycleTheme}
          title={`${t.tooltips.theme}: ${t.themeLabels[themeMode]}`}
        >
          <ThemeIcon size={15} />
        </button>

        <button
          className="icon-btn"
          onClick={onOpenAbout}
          title={t.tooltips.about}
        >
          <Info size={15} />
        </button>

        {customTitlebar && (
          <div className="window-controls">
            <button
              className="window-btn"
              onClick={() => void windowMinimize()}
              title={t.tooltips.minimize}
              aria-label={t.tooltips.minimize}
            >
              <Minus size={14} />
            </button>
            <button
              className="window-btn"
              onClick={() => void windowToggleMaximize()}
              title={t.tooltips.maximize}
              aria-label={t.tooltips.maximize}
            >
              <Square size={11} />
            </button>
            <button
              className="window-btn close"
              onClick={() => void windowClose()}
              title={t.tooltips.closeWindow}
              aria-label={t.tooltips.closeWindow}
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
