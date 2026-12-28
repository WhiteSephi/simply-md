import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useActiveHeading } from '../src/hooks/useActiveHeading';
import { useDocumentTabs } from '../src/hooks/useDocumentTabs';
import { useFileWatcher } from '../src/hooks/useFileWatcher';
import { useKeyboardShortcuts } from '../src/hooks/useKeyboardShortcuts';
import { useTheme } from '../src/hooks/useTheme';
import { useZoom } from '../src/hooks/useZoom';
import { de } from '../src/i18n/de';
import * as tauriApi from '../src/lib/tauriApi';

vi.mock('../src/lib/tauriApi', () => ({
  watchFile: vi.fn().mockResolvedValue(undefined),
  unwatchFile: vi.fn().mockResolvedValue(undefined),
  subscribeFileChanged: vi.fn().mockResolvedValue(() => {}),
  getInitialFile: vi.fn().mockResolvedValue(null),
  showMainWindow: vi.fn().mockResolvedValue(undefined),
  subscribeOpenFile: vi.fn().mockResolvedValue(() => {}),
  subscribeFileDrop: vi.fn().mockResolvedValue(() => {}),
  openMarkdownDialog: vi.fn().mockResolvedValue(null),
  saveMarkdownDialog: vi.fn().mockResolvedValue(null),
  readMarkdownFile: vi.fn().mockResolvedValue(''),
  writeMarkdownFile: vi.fn().mockResolvedValue(undefined),
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
  openLocalFile: vi.fn().mockResolvedValue(undefined),
  revealInFileManager: vi.fn().mockResolvedValue(undefined),
  toLocalAssetUrl: vi.fn((p: string) => p),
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
      onReload: vi.fn(),
      onEscape: vi.fn(),
    };

    render(<ShortcutHarness {...handlers} />);

    fireEvent.keyDown(window, { key: 'o', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'n', ctrlKey: true });
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'w', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'f', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'r', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'F5' });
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
    expect(handlers.onReload).toHaveBeenCalledTimes(2);
    expect(handlers.onChangeMode).toHaveBeenNthCalledWith(1, 'read');
    expect(handlers.onChangeMode).toHaveBeenNthCalledWith(2, 'wysiwyg');
    expect(handlers.onChangeMode).toHaveBeenNthCalledWith(3, 'split');
    expect(handlers.onNextTab).toHaveBeenCalledTimes(1);
    expect(handlers.onPrevTab).toHaveBeenCalledTimes(1);
    expect(handlers.onEscape).toHaveBeenCalledTimes(1);
  });

  it('prevents default browser reload on F5 and Ctrl+R', () => {
    const onReload = vi.fn();
    render(
      <ShortcutHarness
        onOpen={vi.fn()}
        onNew={vi.fn()}
        onSave={vi.fn()}
        onCloseTab={vi.fn()}
        onNextTab={vi.fn()}
        onPrevTab={vi.fn()}
        onSearch={vi.fn()}
        onToggleOutline={vi.fn()}
        onChangeMode={vi.fn()}
        onReload={onReload}
        onEscape={vi.fn()}
      />
    );

    const f5Event = new KeyboardEvent('keydown', { key: 'F5', cancelable: true });
    const ctrlREvent = new KeyboardEvent('keydown', {
      key: 'r',
      ctrlKey: true,
      cancelable: true,
    });

    window.dispatchEvent(f5Event);
    window.dispatchEvent(ctrlREvent);

    expect(f5Event.defaultPrevented).toBe(true);
    expect(ctrlREvent.defaultPrevented).toBe(true);
    expect(onReload).toHaveBeenCalledTimes(2);
  });

  it('triggers zoom handlers for Ctrl++ / Ctrl+- / Ctrl+0', () => {
    const onZoomIn = vi.fn();
    const onZoomOut = vi.fn();
    const onZoomReset = vi.fn();
    render(
      <ShortcutHarness
        onOpen={vi.fn()}
        onNew={vi.fn()}
        onSave={vi.fn()}
        onCloseTab={vi.fn()}
        onNextTab={vi.fn()}
        onPrevTab={vi.fn()}
        onSearch={vi.fn()}
        onToggleOutline={vi.fn()}
        onChangeMode={vi.fn()}
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        onZoomReset={onZoomReset}
        onEscape={vi.fn()}
      />
    );

    fireEvent.keyDown(window, { key: '+', ctrlKey: true });
    fireEvent.keyDown(window, { key: '=', ctrlKey: true });
    fireEvent.keyDown(window, { key: '-', ctrlKey: true });
    fireEvent.keyDown(window, { key: '0', ctrlKey: true });

    expect(onZoomIn).toHaveBeenCalledTimes(2);
    expect(onZoomOut).toHaveBeenCalledTimes(1);
    expect(onZoomReset).toHaveBeenCalledTimes(1);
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

  it('triggers onSyncCheck on mount, focus, and visibilitychange', async () => {
    const onSyncCheck = vi.fn();

    const { unmount } = render(
      <WatcherHarness
        filePath="/home/user/doc.md"
        isDirty={false}
        onAutoReload={vi.fn()}
        onExternalConflict={vi.fn()}
        onSyncCheck={onSyncCheck}
      />
    );

    await act(async () => {});
    expect(onSyncCheck).toHaveBeenCalledTimes(1);
    expect(onSyncCheck).toHaveBeenLastCalledWith('/home/user/doc.md');

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(onSyncCheck).toHaveBeenCalledTimes(2);

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(onSyncCheck).toHaveBeenCalledTimes(3);

    unmount();
  });

  it('cleans up listener if unmounted before subscribeFileChanged resolves', async () => {
    const unlistenSpy = vi.fn();
    let resolveSubscribe: ((fn: () => void) => void) | undefined;
    vi.mocked(tauriApi.subscribeFileChanged).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSubscribe = resolve;
        })
    );

    const { unmount } = render(
      <WatcherHarness
        filePath="/home/user/doc.md"
        isDirty={false}
        onAutoReload={vi.fn()}
        onExternalConflict={vi.fn()}
      />
    );

    unmount();
    await act(async () => {
      resolveSubscribe?.(unlistenSpy);
    });
    expect(unlistenSpy).toHaveBeenCalledTimes(1);
  });
});

function ActiveHeadingHarness() {
  const { activeHeadingIndex, selectHeadingIndex } = useActiveHeading({
    activeTabId: 'tab-1',
    viewMode: 'read',
    content: '# One\n## Two\n### Three',
    headingsCount: 3,
    enabled: true,
  });

  return (
    <div>
      <div data-testid="active-idx">{String(activeHeadingIndex)}</div>
      <button onClick={() => selectHeadingIndex(2)}>jump</button>
      <div className="reader-scroll">
        <article className="markdown-body">
          <h1>One</h1>
          <h2>Two</h2>
          <h3>Three</h3>
        </article>
      </div>
    </div>
  );
}

describe('useActiveHeading', () => {
  it('tracks scrolled headings and supports immediate manual selection', async () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    const { container } = render(<ActiveHeadingHarness />);
    const scroller = container.querySelector('.reader-scroll') as HTMLElement;
    const headings = container.querySelectorAll('h1, h2, h3');

    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      bottom: 500,
      left: 0,
      right: 500,
      width: 500,
      height: 500,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    const tops = [10, 45, 220];
    headings.forEach((el, idx) => {
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        top: tops[idx],
        bottom: tops[idx] + 30,
        left: 0,
        right: 400,
        width: 400,
        height: 30,
        x: 0,
        y: tops[idx],
        toJSON: () => {},
      });
    });

    act(() => {
      fireEvent.scroll(scroller);
    });
    expect(screen.getByTestId('active-idx')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: 'jump' }));
    expect(screen.getByTestId('active-idx')).toHaveTextContent('2');

    vi.restoreAllMocks();
  });
});

function DocumentTabsHarness() {
  const {
    tabs,
    activeTabId,
    activeTab,
    content,
    isDirty,
    autoReloadNotice,
    handleNew,
    handleOpen,
    handleOpenDemo,
    handleCycleTab,
    handleContentChange,
    handleCloseTab,
  } = useDocumentTabs({ locale: 'de', t: de });

  return (
    <div>
      <span data-testid="tab-count">{tabs.length}</span>
      <span data-testid="active-tab">{activeTabId ?? 'none'}</span>
      <span data-testid="content">{content}</span>
      <span data-testid="is-dirty">{String(isDirty)}</span>
      <span data-testid="has-external-change">
        {String(activeTab?.hasExternalChange ?? false)}
      </span>
      <span data-testid="auto-reload-notice">{String(autoReloadNotice)}</span>
      <button onClick={handleNew}>new</button>
      <button onClick={() => void handleOpen()}>open</button>
      <button onClick={handleOpenDemo}>demo</button>
      <button onClick={() => handleCycleTab(1)}>next</button>
      <button onClick={() => handleContentChange('# Changed')}>edit</button>
      <button onClick={() => activeTabId && handleCloseTab(activeTabId)}>close</button>
    </div>
  );
}

describe('useDocumentTabs', () => {
  it('creates, cycles, edits, and closes tabs cleanly', async () => {
    render(<DocumentTabsHarness />);
    await act(async () => {});

    expect(screen.getByTestId('tab-count')).toHaveTextContent('0');

    fireEvent.click(screen.getByRole('button', { name: 'demo' }));
    expect(screen.getByTestId('tab-count')).toHaveTextContent('1');
    expect(screen.getByTestId('is-dirty')).toHaveTextContent('false');
    const firstId = screen.getByTestId('active-tab').textContent;

    fireEvent.click(screen.getByRole('button', { name: 'new' }));
    expect(screen.getByTestId('tab-count')).toHaveTextContent('2');
    const secondId = screen.getByTestId('active-tab').textContent;
    expect(secondId).not.toBe(firstId);

    fireEvent.click(screen.getByRole('button', { name: 'next' }));
    expect(screen.getByTestId('active-tab')).toHaveTextContent(firstId!);

    fireEvent.click(screen.getByRole('button', { name: 'edit' }));
    expect(screen.getByTestId('is-dirty')).toHaveTextContent('true');

    fireEvent.click(screen.getByRole('button', { name: 'next' }));
    // Close clean demo tab after cycling? Wait: firstId is dirty, secondId is dirty (# \n vs '').
    // Test closing dirty tab with confirm returning true:
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(screen.getByTestId('tab-count')).toHaveTextContent('1');
    vi.restoreAllMocks();
  });

  it('auto-reloads changed disk content when clean, ignores unchanged content, and flags conflict when dirty', async () => {
    let listener: ((path: string) => void) | undefined;
    vi.mocked(tauriApi.subscribeFileChanged).mockImplementation(async (cb) => {
      listener = cb;
      return () => {};
    });
    vi.mocked(tauriApi.openMarkdownDialog).mockResolvedValue('C:\\docs\\notes.md');
    vi.mocked(tauriApi.readMarkdownFile).mockResolvedValue('# Initial');

    render(<DocumentTabsHarness />);
    await act(async () => {});

    fireEvent.click(screen.getByRole('button', { name: 'open' }));
    await act(async () => {});

    expect(screen.getByTestId('content')).toHaveTextContent('# Initial');
    expect(screen.getByTestId('auto-reload-notice')).toHaveTextContent('false');

    // Unchanged content should not trigger auto-reload notice.
    vi.mocked(tauriApi.readMarkdownFile).mockResolvedValue('# Initial');
    await act(async () => {
      listener?.('C:\\docs\\notes.md');
    });
    expect(screen.getByTestId('auto-reload-notice')).toHaveTextContent('false');

    // Changed content on a clean tab should auto-reload and show notice.
    vi.mocked(tauriApi.readMarkdownFile).mockResolvedValue('# Updated externally');
    await act(async () => {
      listener?.('c:/docs/notes.md');
    });
    expect(screen.getByTestId('content')).toHaveTextContent('# Updated externally');
    expect(screen.getByTestId('auto-reload-notice')).toHaveTextContent('true');

    // Changed content on a dirty tab should flag conflict instead of overwriting.
    fireEvent.click(screen.getByRole('button', { name: 'edit' }));
    expect(screen.getByTestId('is-dirty')).toHaveTextContent('true');
    vi.mocked(tauriApi.readMarkdownFile).mockResolvedValue('# Updated again');
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(screen.getByTestId('content')).toHaveTextContent('# Changed');
    expect(screen.getByTestId('has-external-change')).toHaveTextContent('true');
  });
});

function ZoomHarness() {
  const { zoom, resetZoom } = useZoom();
  return (
    <div>
      <span data-testid="zoom">{zoom}</span>
      <button onClick={resetZoom}>reset</button>
    </div>
  );
}

describe('useZoom', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('zooms in and out with Ctrl+wheel and ignores normal wheel events', () => {
    render(<ZoomHarness />);
    expect(screen.getByTestId('zoom')).toHaveTextContent('100');

    const normalWheel = new WheelEvent('wheel', { deltaY: -100, cancelable: true });
    act(() => {
      window.dispatchEvent(normalWheel);
    });
    expect(normalWheel.defaultPrevented).toBe(false);
    expect(screen.getByTestId('zoom')).toHaveTextContent('100');

    const zoomInWheel = new WheelEvent('wheel', {
      deltaY: -100,
      ctrlKey: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(zoomInWheel);
    });
    expect(zoomInWheel.defaultPrevented).toBe(true);
    expect(screen.getByTestId('zoom')).toHaveTextContent('110');

    const zoomOutWheel = new WheelEvent('wheel', {
      deltaY: 100,
      ctrlKey: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(zoomOutWheel);
    });
    expect(zoomOutWheel.defaultPrevented).toBe(true);
    expect(screen.getByTestId('zoom')).toHaveTextContent('100');
  });
});
