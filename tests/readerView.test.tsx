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
});
