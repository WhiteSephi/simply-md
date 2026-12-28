import { describe, expect, it } from 'vitest';
import { toggleTaskCheckbox } from '../src/lib/markdownTasks';

describe('toggleTaskCheckbox', () => {
  it('toggles unchecked and checked tasks by index', () => {
    const md = ['- [ ] First', '- [x] Second', '  - [ ] Nested'].join('\n');
    expect(toggleTaskCheckbox(md, 0)).toBe(
      ['- [x] First', '- [x] Second', '  - [ ] Nested'].join('\n')
    );
    expect(toggleTaskCheckbox(md, 1)).toBe(
      ['- [ ] First', '- [ ] Second', '  - [ ] Nested'].join('\n')
    );
    expect(toggleTaskCheckbox(md, 2)).toBe(
      ['- [ ] First', '- [x] Second', '  - [x] Nested'].join('\n')
    );
  });

  it('skips task-like lines inside fenced code blocks', () => {
    const md = ['```md', '- [ ] Not a real task', '```', '- [ ] Real task'].join('\n');
    expect(toggleTaskCheckbox(md, 0)).toBe(
      ['```md', '- [ ] Not a real task', '```', '- [x] Real task'].join('\n')
    );
  });

  it('returns original markdown when index is out of bounds', () => {
    const md = '- [ ] Only task';
    expect(toggleTaskCheckbox(md, 5)).toBe(md);
    expect(toggleTaskCheckbox(md, -1)).toBe(md);
  });
});
