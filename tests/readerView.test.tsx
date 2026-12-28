import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReaderView } from '../src/components/ReaderView';
import { de } from '../src/i18n/de';

describe('ReaderView', () => {
  it('wraps tables, injects code copy buttons, and copies code', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const md = [
      '| Col | Val |',
      '| --- | --- |',
      '| A | 1 |',
      '',
      '```js',
      'console.log(1);',
      '```',
    ].join('\n');

    const { container } = render(
      <ReaderView
        t={de}
        markdown={md}
        searchQuery=""
        activeMatchIndex={0}
        onMatchCountChange={vi.fn()}
      />
    );

    expect(container.querySelector('.table-wrapper table')).toBeInTheDocument();

    const copyBtn = screen.getByRole('button', { name: de.codeBlock.copy });
    fireEvent.click(copyBtn);
    expect(writeText).toHaveBeenCalledWith('console.log(1);');
  });

  it('highlights search matches and reports match count', () => {
    const onMatchCountChange = vi.fn();
    const { container } = render(
      <ReaderView
        t={de}
        markdown={'Alpha beta\n\nAlpha gamma'}
        searchQuery="alpha"
        activeMatchIndex={1}
        onMatchCountChange={onMatchCountChange}
      />
    );

    expect(onMatchCountChange).toHaveBeenLastCalledWith(2);
    const hits = container.querySelectorAll('mark.search-hit');
    expect(hits).toHaveLength(2);
    expect(hits[1]).toHaveClass('search-hit-active');
  });

  it('highlights active block and emits clicked source line (ignoring links)', () => {
    const scrollRef = createRef<HTMLDivElement>();
    const onSelectSourceLine = vi.fn();
    const md = ['# Title', '', 'Paragraph with [link](https://example.com).'].join('\n');

    const { container } = render(
      <ReaderView
        t={de}
        markdown={md}
        searchQuery=""
        activeMatchIndex={0}
        onMatchCountChange={vi.fn()}
        scrollRef={scrollRef}
        activeSourceLine={3}
        onSelectSourceLine={onSelectSourceLine}
        compact
      />
    );

    const activeBlock = container.querySelector('.sync-active-block');
    expect(activeBlock?.tagName).toBe('P');

    const heading = screen.getByText('Title');
    fireEvent.click(heading);
    expect(onSelectSourceLine).toHaveBeenCalledWith(1);

    onSelectSourceLine.mockClear();
    const link = screen.getByRole('link', { name: 'link' });
    fireEvent.click(link);
    expect(onSelectSourceLine).not.toHaveBeenCalled();
  });

  it('prevents default navigation and calls onOpenLink for relative markdown links', () => {
    const onOpenLink = vi.fn();
    render(
      <ReaderView
        t={de}
        markdown="See [details](docs/sub.md) for more."
        searchQuery=""
        activeMatchIndex={0}
        onMatchCountChange={vi.fn()}
        onOpenLink={onOpenLink}
      />
    );

    const link = screen.getByRole('link', { name: 'details' });
    const notPrevented = fireEvent.click(link);
    expect(notPrevented).toBe(false);
    expect(onOpenLink).toHaveBeenCalledWith('docs/sub.md');
  });

  it('smooth-scrolls to heading for anchor links without calling onOpenLink', () => {
    const onOpenLink = vi.fn();
    const originalEscape = globalThis.CSS?.escape;
    if (!globalThis.CSS) {
      Object.defineProperty(globalThis, 'CSS', {
        value: { escape: (value: string) => value },
        configurable: true,
      });
    } else if (!globalThis.CSS.escape) {
      globalThis.CSS.escape = (value: string) => value;
    }

    const md = ['# Target Section', '', 'Jump to [target](#target-section).'].join('\n');
    render(
      <ReaderView
        t={de}
        markdown={md}
        searchQuery=""
        activeMatchIndex={0}
        onMatchCountChange={vi.fn()}
        onOpenLink={onOpenLink}
      />
    );

    const heading = screen.getByRole('heading', { name: 'Target Section' });
    const scrollIntoView = vi.fn();
    heading.scrollIntoView = scrollIntoView;

    const anchor = screen.getByRole('link', { name: 'target' });
    const notPrevented = fireEvent.click(anchor);
    expect(notPrevented).toBe(false);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(onOpenLink).not.toHaveBeenCalled();

    if (originalEscape && globalThis.CSS) {
      globalThis.CSS.escape = originalEscape;
    }
  });

  it('makes task checkboxes interactive and calls onToggleTask with index', () => {
    const onToggleTask = vi.fn();
    render(
      <ReaderView
        t={de}
        markdown={'- [ ] Task one\n- [x] Task two'}
        searchQuery=""
        activeMatchIndex={0}
        onMatchCountChange={vi.fn()}
        onToggleTask={onToggleTask}
      />
    );

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes[0]).not.toBeDisabled();
    fireEvent.click(checkboxes[1]);
    expect(onToggleTask).toHaveBeenCalledWith(1);
  });

  it('renders frontmatter metadata card and resolves local image src', () => {
    const md = [
      '---',
      'author: Demo',
      '---',
      '',
      '![Sketch](img/sketch.png)',
    ].join('\n');

    render(
      <ReaderView
        t={de}
        markdown={md}
        filePath="C:\\Users\\demo\\docs\\PLAN.md"
        searchQuery=""
        activeMatchIndex={0}
        onMatchCountChange={vi.fn()}
      />
    );

    expect(screen.getByText('author')).toBeInTheDocument();
    expect(screen.getByText('Demo')).toBeInTheDocument();
    const img = screen.getByRole('img', { name: 'Sketch' });
    expect(img.getAttribute('src')).toBe('C:\\Users\\demo\\docs\\img\\sketch.png');
  });
});
