import { describe, expect, it } from 'vitest';
import { extractHeadings, renderMarkdown } from '../src/lib/markdown';

describe('renderMarkdown', () => {
  it('renders GFM tables, task lists, and syntax-highlighted code blocks', () => {
    const md = [
      '| Name | Status |',
      '| :--- | :--- |',
      '| Tests | OK |',
      '',
      '- [x] Done task',
      '- [ ] Open task',
      '',
      '```ts',
      'const x: number = 42;',
      '```',
    ].join('\n');

    const { html } = renderMarkdown(md);
    expect(html).toContain('<table ');
    expect(html).toContain('<th align="left">Name</th>');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('checked=""');
    expect(html).toContain('class="hljs language-ts"');
  });

  it('generates unique heading slugs and extracts H1-H4 only', () => {
    const md = [
      '# Übersicht Setup',
      '## Abschnitt',
      '## Abschnitt',
      '### Detail',
      '#### Unterpunkt',
      '##### Ignoriert',
    ].join('\n');

    const headings = extractHeadings(md);
    expect(headings).toEqual([
      { id: 'übersicht-setup', text: 'Übersicht Setup', level: 1 },
      { id: 'abschnitt', text: 'Abschnitt', level: 2 },
      { id: 'abschnitt-1', text: 'Abschnitt', level: 2 },
      { id: 'detail', text: 'Detail', level: 3 },
      { id: 'unterpunkt', text: 'Unterpunkt', level: 4 },
    ]);
  });

  it('attaches data-source-line and data-source-end-line to blocks', () => {
    const md = ['# Title', '', 'First line', 'Second line', '', '- Item A', '- Item B'].join(
      '\n'
    );

    const { html } = renderMarkdown(md);
    expect(html).toContain('<h1 data-source-line="1"');
    expect(html).toContain('<p data-source-line="3"');
    expect(html).toContain('<ul data-source-line="6"');
  });

  it('sanitizes XSS payloads via DOMPurify', () => {
    const md = 'Hello <script>alert(1)</script><img src="x" onerror="alert(2)" />';
    const { html } = renderMarkdown(md);

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('onerror=');
  });

  it('resolves reference-style links across top-level blocks', () => {
    const md = ['Visit [simply-md][repo].', '', '[repo]: https://github.com/WhiteSephi/simply-md'].join(
      '\n'
    );

    const { html } = renderMarkdown(md);
    expect(html).toContain('href="https://github.com/WhiteSephi/simply-md"');
    expect(html).toContain('>simply-md</a>');
  });

  it('renders all GitHub alert callout types', () => {
    const md = [
      '> [!NOTE]',
      '> Helpful context',
      '',
      '> [!TIP] Keep it simple',
      '',
      '> [!IMPORTANT]',
      '> Key detail',
      '',
      '> [!WARNING]',
      '> Watch out',
      '',
      '> [!CAUTION]',
      '> High risk',
    ].join('\n');

    const { html } = renderMarkdown(md);
    expect(html).toContain('markdown-alert-note');
    expect(html).toContain('markdown-alert-tip');
    expect(html).toContain('markdown-alert-important');
    expect(html).toContain('markdown-alert-warning');
    expect(html).toContain('markdown-alert-caution');
    expect(html).toContain('>Keep it simple</p>');
  });

  it('extracts YAML frontmatter and preserves body data-source-line offsets', () => {
    const md = [
      '---',
      'title: "Demo Plan"',
      'tags:',
      '  - docs',
      '  - local',
      '---',
      '# Heading',
    ].join('\n');

    const { html, frontmatter } = renderMarkdown(md);
    expect(frontmatter).toEqual([
      { key: 'title', value: 'Demo Plan' },
      { key: 'tags', value: 'docs, local' },
    ]);
    expect(html).toContain('<h1 data-source-line="7"');
  });
});
