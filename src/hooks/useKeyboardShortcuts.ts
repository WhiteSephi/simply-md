import { useEffect } from 'react';
import { ViewMode } from '../types';

interface ShortcutHandlers {
  onOpen: () => void;
  onNew: () => void;
  onSave: () => void;
  onSearch: () => void;
  onToggleOutline: () => void;
  onChangeMode: (mode: ViewMode) => void;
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

      if (!mod) {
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
        case 'f':
          event.preventDefault();
          handlers.onSearch();
          break;
        case 'b':
          event.preventDefault();
          handlers.onToggleOutline();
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
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers]);
}
