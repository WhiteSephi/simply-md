import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useFileWatcher } from '../src/hooks/useFileWatcher';
import { useKeyboardShortcuts } from '../src/hooks/useKeyboardShortcuts';
import { useTheme } from '../src/hooks/useTheme';
import * as tauriApi from '../src/lib/tauriApi';

vi.mock('../src/lib/tauriApi', () => ({
  watchFile: vi.fn().mockResolvedValue(undefined),
  unwatchFile: vi.fn().mockResolvedValue(undefined),
  subscribeFileChanged: vi.fn(),
}));

function ThemeHarness() {
  const { themeMode, resolvedTheme, cycleTheme } = useTheme();
  return (
    <button onClick={cycleTheme}>
      {themeMode}:{resolvedTheme}
    </button>
  );
}

describe('useTheme', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('cycles through system -> light -> dark -> system and updates data-theme', () => {
    render(<ThemeHarness />);
    const btn = screen.getByRole('button');
    expect(btn).toHaveTextContent('system:light');

    fireEvent.click(btn);
    expect(btn).toHaveTextContent('light:light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    fireEvent.click(btn);
    expect(btn).toHaveTextContent('dark:dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    fireEvent.click(btn);
    expect(btn).toHaveTextContent('system:light');
  });
});

function ShortcutHarness(props: Parameters<typeof useKeyboardShortcuts>[0]) {
  useKeyboardShortcuts(props);
  return null;
}

describe('useKeyboardShortcuts', () => {
  it('triggers handlers for Ctrl shortcuts, Ctrl+Tab, and Escape', () => {
    const handlers = {
      onOpen: vi.fn(),
      onNew: vi.fn(),
      onSave: vi.fn(),
      onCloseTab: vi.fn(),
      onNextTab: vi.fn(),
      onPrevTab: vi.fn(),
      onSearch: vi.fn(),
      onToggleOutline: vi.fn(),
      onChangeMode: vi.fn(),
      onEscape: vi.fn(),
    };

    render(<ShortcutHarness {...handlers} />);

    fireEvent.keyDown(window, { key: 'o', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'n', ctrlKey: true });
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'w', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'f', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    fireEvent.keyDown(window, { key: '1', ctrlKey: true });
    fireEvent.keyDown(window, { key: '2', ctrlKey: true });
    fireEvent.keyDown(window, { key: '3', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'Tab', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'Tab', ctrlKey: true, shiftKey: true });
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(handlers.onOpen).toHaveBeenCalledTimes(1);
    expect(handlers.onNew).toHaveBeenCalledTimes(1);
    expect(handlers.onSave).toHaveBeenCalledTimes(1);
    expect(handlers.onCloseTab).toHaveBeenCalledTimes(1);
    expect(handlers.onSearch).toHaveBeenCalledTimes(1);
    expect(handlers.onToggleOutline).toHaveBeenCalledTimes(1);
    expect(handlers.onChangeMode).toHaveBeenNthCalledWith(1, 'read');
    expect(handlers.onChangeMode).toHaveBeenNthCalledWith(2, 'wysiwyg');
    expect(handlers.onChangeMode).toHaveBeenNthCalledWith(3, 'split');
    expect(handlers.onNextTab).toHaveBeenCalledTimes(1);
    expect(handlers.onPrevTab).toHaveBeenCalledTimes(1);
    expect(handlers.onEscape).toHaveBeenCalledTimes(1);
  });
});

function WatcherHarness(props: Parameters<typeof useFileWatcher>[0]) {
  useFileWatcher(props);
  return null;
}

describe('useFileWatcher', () => {
  it('auto-reloads when clean and flags conflict when dirty', async () => {
    let listener: ((path: string) => void) | undefined;
    vi.mocked(tauriApi.subscribeFileChanged).mockImplementation(async (cb) => {
      listener = cb;
      return () => {};
    });

    const onAutoReload = vi.fn();
    const onExternalConflict = vi.fn();

    const { rerender } = render(
      <WatcherHarness
        filePath="/home/user/doc.md"
        isDirty={false}
        onAutoReload={onAutoReload}
        onExternalConflict={onExternalConflict}
      />
    );

    await act(async () => {});
    expect(tauriApi.watchFile).toHaveBeenCalledWith('/home/user/doc.md');

    act(() => {
      listener?.('/home/user/doc.md');
    });
    expect(onAutoReload).toHaveBeenCalledWith('/home/user/doc.md');
    expect(onExternalConflict).not.toHaveBeenCalled();

    rerender(
      <WatcherHarness
        filePath="/home/user/doc.md"
        isDirty={true}
        onAutoReload={onAutoReload}
        onExternalConflict={onExternalConflict}
      />
    );

    act(() => {
      listener?.('/home/user/doc.md');
    });
    expect(onExternalConflict).toHaveBeenCalledTimes(1);

    rerender(
      <WatcherHarness
        filePath={null}
        isDirty={false}
        onAutoReload={onAutoReload}
        onExternalConflict={onExternalConflict}
      />
    );
    expect(tauriApi.unwatchFile).toHaveBeenCalled();
  });
});
