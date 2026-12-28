import { describe, expect, it } from 'vitest';
import {
  getBaseName,
  normalizePathKey,
  resolveLinkTarget,
  resolveLocalAssetPath,
} from '../src/lib/pathUtils';

describe('pathUtils', () => {
  it('extracts basenames for both Windows and Linux paths', () => {
    expect(getBaseName('C:\\Users\\demo\\notes.md')).toBe('notes.md');
    expect(getBaseName('/home/demo/Documents/README.md')).toBe('README.md');
    expect(getBaseName('local.md')).toBe('local.md');
  });

  it('normalizes Windows paths case-insensitively and strips verbatim prefixes', () => {
    expect(normalizePathKey('C:\\Docs\\README.md')).toBe(
      normalizePathKey('c:/docs/readme.md')
    );
    expect(normalizePathKey('\\\\?\\C:\\Docs\\README.md')).toBe('c:/docs/readme.md');
    expect(normalizePathKey('\\\\?\\UNC\\Server\\Share\\Doc.md')).toBe(
      '//server/share/doc.md'
    );
    expect(normalizePathKey('\\\\Server\\Share\\Doc.md')).toBe('//server/share/doc.md');
  });

  it('keeps Linux/POSIX paths case-sensitive', () => {
    expect(normalizePathKey('/home/user/Readme.md')).toBe('/home/user/Readme.md');
    expect(normalizePathKey('/home/user/Readme.md')).not.toBe(
      normalizePathKey('/home/user/readme.md')
    );
  });
});

describe('resolveLinkTarget', () => {
  it('resolves relative markdown links on Windows and POSIX paths', () => {
    expect(resolveLinkTarget('C:\\Users\\demo\\docs\\PLAN.md', 'notes.md')).toEqual({
      kind: 'markdown',
      path: 'C:\\Users\\demo\\docs\\notes.md',
      fragment: null,
    });
    expect(
      resolveLinkTarget('\\\\?\\C:\\Users\\demo\\docs\\PLAN.md', './sub/detail.md')
    ).toEqual({
      kind: 'markdown',
      path: 'C:\\Users\\demo\\docs\\sub\\detail.md',
      fragment: null,
    });
    expect(resolveLinkTarget('/home/demo/docs/sub/index.md', '../guide.md')).toEqual({
      kind: 'markdown',
      path: '/home/demo/docs/guide.md',
      fragment: null,
    });
  });

  it('decodes URL-encoded spaces and strips fragment/query from markdown links', () => {
    expect(
      resolveLinkTarget('/home/demo/docs/PLAN.md', 'my%20notes.md?raw=1#section-2')
    ).toEqual({
      kind: 'markdown',
      path: '/home/demo/docs/my notes.md',
      fragment: 'section-2',
    });
  });

  it('classifies non-markdown local files as file targets', () => {
    expect(resolveLinkTarget('C:\\Users\\demo\\docs\\PLAN.md', 'img/sketch.png')).toEqual({
      kind: 'file',
      path: 'C:\\Users\\demo\\docs\\img\\sketch.png',
    });
    expect(resolveLinkTarget('/home/demo/docs/PLAN.md', 'preview.html')).toEqual({
      kind: 'file',
      path: '/home/demo/docs/preview.html',
    });
    expect(resolveLinkTarget('/home/demo/docs/PLAN.md', 'quote.pdf')).toEqual({
      kind: 'file',
      path: '/home/demo/docs/quote.pdf',
    });
  });

  it('handles file URIs for Windows and POSIX', () => {
    expect(resolveLinkTarget(null, 'file:///C:/Users/demo/docs/my%20doc.md')).toEqual({
      kind: 'markdown',
      path: 'C:\\Users\\demo\\docs\\my doc.md',
      fragment: null,
    });
    expect(resolveLinkTarget(null, 'file:///home/demo/docs/report.pdf')).toEqual({
      kind: 'file',
      path: '/home/demo/docs/report.pdf',
    });
  });

  it('classifies anchors, external URLs, ignored schemes, and unresolved relative links', () => {
    expect(resolveLinkTarget('/home/demo/docs/PLAN.md', '#my%20heading')).toEqual({
      kind: 'anchor',
      id: 'my heading',
    });
    expect(resolveLinkTarget('/home/demo/docs/PLAN.md', 'https://example.com/page')).toEqual({
      kind: 'external',
      url: 'https://example.com/page',
    });
    expect(resolveLinkTarget('/home/demo/docs/PLAN.md', 'javascript:alert(1)')).toEqual({
      kind: 'ignore',
    });
    expect(resolveLinkTarget(null, 'docs/notes.md')).toEqual({
      kind: 'unresolved',
      href: 'docs/notes.md',
    });
  });
});

describe('resolveLocalAssetPath', () => {
  it('resolves relative local image paths against the base file', () => {
    expect(
      resolveLocalAssetPath('\\\\?\\C:\\Users\\demo\\docs\\PLAN.md', './img/photo%201.png')
    ).toBe('C:\\Users\\demo\\docs\\img\\photo 1.png');
    expect(resolveLocalAssetPath('/home/demo/docs/sub/a.md', '../pic.webp')).toBe(
      '/home/demo/docs/pic.webp'
    );
  });

  it('ignores remote/data URLs and unresolved relative paths without baseFilePath', () => {
    expect(resolveLocalAssetPath('/home/demo/docs/a.md', 'https://example.com/a.png')).toBeNull();
    expect(resolveLocalAssetPath('/home/demo/docs/a.md', 'data:image/png;base64,abc')).toBeNull();
    expect(resolveLocalAssetPath(null, 'img/local.png')).toBeNull();
  });
});
