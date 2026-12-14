import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AboutModal } from '../src/components/AboutModal';
import { ExternalChangeBanner } from '../src/components/ExternalChangeBanner';
import { OutlineSidebar } from '../src/components/OutlineSidebar';
import { SearchBar } from '../src/components/SearchBar';
import { TabBar } from '../src/components/TabBar';
import { TopBar } from '../src/components/TopBar';
import { WelcomeScreen } from '../src/components/WelcomeScreen';
import { de } from '../src/i18n/de';
import { DocumentTab } from '../src/types';

describe('TabBar', () => {
  it('renders nothing when no tabs are open', () => {
    const { container } = render(
      <TabBar
        t={de}
        tabs={[]}
        activeTabId={null}
        onSelectTab={vi.fn()}
        onCloseTab={vi.fn()}
        onNewTab={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('handles tab selection, dirty dot, middle-click close, and new tab button', () => {
    const tabs: DocumentTab[] = [
      {
        id: '1',
        filePath: 'C:\\docs\\readme.md',
        content: '# Hi',
        savedContent: '# Hi',
        viewMode: 'read',
        hasExternalChange: false,
      },
      {
        id: '2',
        filePath: 'C:\\docs\\notes.md',
        content: '# Edited',
        savedContent: '# Old',
        viewMode: 'split',
        hasExternalChange: false,
      },
    ];

    const onSelect = vi.fn();
    const onClose = vi.fn();
    const onNew = vi.fn();

    render(
      <TabBar
        t={de}
        tabs={tabs}
        activeTabId="1"
        onSelectTab={onSelect}
        onCloseTab={onClose}
        onNewTab={onNew}
      />
    );

    expect(screen.getByText('readme.md')).toBeInTheDocument();
    expect(screen.getByText('notes.md')).toBeInTheDocument();
    expect(screen.getByTitle(de.unsavedChanges)).toBeInTheDocument();

    fireEvent.click(screen.getByText('notes.md'));
    expect(onSelect).toHaveBeenCalledWith('2');

    const closeButtons = screen.getAllByTitle(de.tabs.close);
    fireEvent.click(closeButtons[0]);
    expect(onClose).toHaveBeenCalledWith('1');

    fireEvent.mouseDown(screen.getByText('notes.md'), { button: 1 });
    expect(onClose).toHaveBeenCalledWith('2');

    fireEvent.click(screen.getByTitle(de.tabs.newTab));
    expect(onNew).toHaveBeenCalledTimes(1);
  });
});

describe('OutlineSidebar', () => {
  it('renders empty message when there are no headings', () => {
    render(<OutlineSidebar t={de} headings={[]} onSelectHeading={vi.fn()} />);
    expect(screen.getByText(de.outline.empty)).toBeInTheDocument();
  });

  it('renders headings and calls onSelectHeading with id and index', () => {
    const onSelectHeading = vi.fn();
    render(
      <OutlineSidebar
        t={de}
        headings={[
          { id: 'intro', text: 'Intro', level: 1 },
          { id: 'details', text: 'Details', level: 2 },
        ]}
        activeIndex={1}
        onSelectHeading={onSelectHeading}
      />
    );

    const introBtn = screen.getByRole('button', { name: 'Intro' });
    const detailsBtn = screen.getByRole('button', { name: 'Details' });
    expect(introBtn).not.toHaveClass('active');
    expect(detailsBtn).toHaveClass('level-2');
    expect(detailsBtn).toHaveClass('active');
    expect(detailsBtn).toHaveAttribute('aria-current', 'location');
    fireEvent.click(detailsBtn);
    expect(onSelectHeading).toHaveBeenCalledWith('details', 1);
  });
});

describe('SearchBar', () => {
  it('shows match counts and handles Enter, Shift+Enter, and Escape', () => {
    const onNext = vi.fn();
    const onPrev = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(
      <SearchBar
        t={de}
        query="test"
        totalMatches={5}
        activeMatch={1}
        onChangeQuery={vi.fn()}
        onNext={onNext}
        onPrev={onPrev}
        onClose={onClose}
      />
    );

    expect(screen.getByText('2 / 5')).toBeInTheDocument();

    const input = screen.getByPlaceholderText(de.search.placeholder);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onNext).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(onPrev).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <SearchBar
        t={de}
        query="missing"
        totalMatches={0}
        activeMatch={0}
        onChangeQuery={vi.fn()}
        onNext={onNext}
        onPrev={onPrev}
        onClose={onClose}
      />
    );
    expect(screen.getByText(de.search.noResults)).toBeInTheDocument();
  });
});

describe('AboutModal', () => {
  it('displays app metadata and closes on Escape', async () => {
    const onClose = vi.fn();
    render(<AboutModal t={de} onClose={onClose} />);

    expect(screen.getByText('simply-md')).toBeInTheDocument();
    expect(await screen.findByText(/web \(x86_64\)/)).toBeInTheDocument();
    expect(screen.getByText(de.about.byAuthor)).toBeInTheDocument();
    expect(screen.getByText(de.about.notesValue)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('TopBar, WelcomeScreen, and ExternalChangeBanner', () => {
  it('handles TopBar actions, mode switches, and save button state', () => {
    const onOpen = vi.fn();
    const onSave = vi.fn();
    const onChangeMode = vi.fn();
    const onOpenAbout = vi.fn();

    render(
      <TopBar
        t={de}
        fileName="guide.md"
        hasDocument={true}
        isDirty={true}
        autoReloadNotice={true}
        viewMode="read"
        showOutline={true}
        showSearch={false}
        themeMode="dark"
        onOpen={onOpen}
        onNew={vi.fn()}
        onSave={onSave}
        onChangeMode={onChangeMode}
        onToggleOutline={vi.fn()}
        onToggleSearch={vi.fn()}
        onCycleTheme={vi.fn()}
        onOpenAbout={onOpenAbout}
      />
    );

    expect(screen.getByText('guide.md')).toBeInTheDocument();
    expect(screen.getByText(de.externalChange.autoReloaded)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: de.openFile }));
    expect(onOpen).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: de.save }));
    expect(onSave).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('tab', { name: de.modes.split }));
    expect(onChangeMode).toHaveBeenCalledWith('split');

    fireEvent.click(screen.getByTitle(de.tooltips.about));
    expect(onOpenAbout).toHaveBeenCalledTimes(1);
  });

  it('triggers WelcomeScreen and ExternalChangeBanner callbacks', () => {
    const onOpen = vi.fn();
    const onNew = vi.fn();
    const onOpenDemo = vi.fn();
    render(<WelcomeScreen t={de} onOpen={onOpen} onNew={onNew} onOpenDemo={onOpenDemo} />);

    fireEvent.click(screen.getByRole('button', { name: de.welcome.openButton }));
    fireEvent.click(screen.getByRole('button', { name: de.welcome.newButton }));
    fireEvent.click(screen.getByRole('button', { name: de.welcome.demoButton }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onNew).toHaveBeenCalledTimes(1);
    expect(onOpenDemo).toHaveBeenCalledTimes(1);

    const onReload = vi.fn();
    const onDismiss = vi.fn();
    render(<ExternalChangeBanner t={de} onReload={onReload} onDismiss={onDismiss} />);

    fireEvent.click(screen.getByRole('button', { name: de.externalChange.reload }));
    fireEvent.click(screen.getByRole('button', { name: de.externalChange.keep }));
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
