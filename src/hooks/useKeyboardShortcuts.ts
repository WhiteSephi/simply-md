import { useEffect } from 'react';
import { ViewMode } from '../types';

interface ShortcutHandlers {
  onOpen: () => void;
  onNew: () => void;
  onSave: () => void;
  onCloseTab: () => void;
  onNextTab: () => void;
  onPrevTab: () => void;
  onSearch: () => void;
  onToggleOutline: () => void;
  onChangeMode: (mode: ViewMode) => void;
  onReload?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomReset?: () => void;
  onEscape: () => void;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;

      if (event.key === 'Escape') {
        handlers.onEscape();
        return;
      }

      if (event.key === 'F5' && !mod && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        handlers.onReload?.();
        return;
      }

      if (!mod) {
        return;
      }

      if (event.key === 'Tab') {
        event.preventDefault();
        if (event.shiftKey) {
          handlers.onPrevTab();
        } else {
          handlers.onNextTab();
        }
        return;
      }

      switch (event.key.toLowerCase()) {
        case 'o':
          event.preventDefault();
          handlers.onOpen();
          break;
        case 'n':
          event.preventDefault();
          handlers.onNew();
          break;
        case 's':
          event.preventDefault();
          handlers.onSave();
          break;
        case 'w':
          event.preventDefault();
          handlers.onCloseTab();
          break;
        case 'f':
          event.preventDefault();
          handlers.onSearch();
          break;
        case 'b':
          event.preventDefault();
          handlers.onToggleOutline();
          break;
        case 'r':
          event.preventDefault();
          handlers.onReload?.();
          break;
        case '1':
          event.preventDefault();
          handlers.onChangeMode('read');
          break;
        case '2':
          event.preventDefault();
          handlers.onChangeMode('wysiwyg');
          break;
        case '3':
          event.preventDefault();
          handlers.onChangeMode('split');
          break;
        case '+':
        case '=':
          event.preventDefault();
          handlers.onZoomIn?.();
          break;
        case '-':
        case '_':
          event.preventDefault();
          handlers.onZoomOut?.();
          break;
        case '0':
          event.preventDefault();
          handlers.onZoomReset?.();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers]);
}
