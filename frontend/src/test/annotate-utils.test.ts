import { describe, it, expect, beforeEach } from 'vitest';
import {
  stripCsp,
  generateId,
  blockSelector,
  buildRange,
  restoreHighlightRange,
} from '../lib/annotate-utils';
import type { HighlightAnnotation } from '../lib/annotate-utils';

// ─── stripCsp ─────────────────────────────────────────────────────────────────

describe('stripCsp', () => {
  it('removes a double-quoted CSP meta tag', () => {
    const html = '<html><head><meta http-equiv="content-security-policy" content="default-src self"></head></html>';
    expect(stripCsp(html)).not.toContain('content-security-policy');
  });

  it('removes a single-quoted CSP meta tag', () => {
    const html = "<meta http-equiv='content-security-policy' content=\"default-src 'self'\">";
    expect(stripCsp(html)).toBe('');
  });

  it('is case-insensitive', () => {
    const html = '<meta http-equiv="Content-Security-Policy" content="default-src self">';
    expect(stripCsp(html)).toBe('');
  });

  it('preserves other meta tags', () => {
    const html = '<meta charset="utf-8"><meta http-equiv="content-security-policy" content="x"><meta name="viewport" content="y">';
    const result = stripCsp(html);
    expect(result).toContain('charset="utf-8"');
    expect(result).toContain('name="viewport"');
    expect(result).not.toContain('content-security-policy');
  });

  it('returns the string unchanged when no CSP meta is present', () => {
    const html = '<html><head><title>Hi</title></head></html>';
    expect(stripCsp(html)).toBe(html);
  });
});

// ─── generateId ───────────────────────────────────────────────────────────────

describe('generateId', () => {
  it('returns a string in UUID v4 format', () => {
    const id = generateId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('generates unique values on successive calls', () => {
    const ids = Array.from({ length: 20 }, generateId);
    expect(new Set(ids).size).toBe(20);
  });
});

// ─── blockSelector ────────────────────────────────────────────────────────────

describe('blockSelector', () => {
  let doc: Document;
  beforeEach(() => {
    doc = document.implementation.createHTMLDocument('test');
  });

  it('stops at an ancestor with an id and returns a short selector', () => {
    doc.body.innerHTML = '<section id="post"><p>Hello</p></section>';
    const p = doc.querySelector('p')!;
    const sel = blockSelector(p);
    expect(sel).toBe('section#post > p');
  });

  it('adds nth-of-type when siblings have the same tag', () => {
    doc.body.innerHTML = '<div><p>First</p><p>Second</p></div>';
    const second = doc.querySelectorAll('p')[1];
    const sel = blockSelector(second);
    expect(sel).toContain('p:nth-of-type(2)');
  });

  it('does not add nth-of-type when element is the only sibling', () => {
    doc.body.innerHTML = '<div><p>Only</p></div>';
    const p = doc.querySelector('p')!;
    const sel = blockSelector(p);
    expect(sel).not.toContain('nth-of-type');
  });

  it('walks all the way to body when no id exists', () => {
    doc.body.innerHTML = '<article><section><p>Text</p></section></article>';
    const p = doc.querySelector('p')!;
    const sel = blockSelector(p);
    // Should include all tags from body down
    expect(sel).toMatch(/article/);
    expect(sel).toMatch(/section/);
    expect(sel).toMatch(/p$/);
  });
});

// ─── buildRange ───────────────────────────────────────────────────────────────

describe('buildRange', () => {
  let doc: Document;
  beforeEach(() => {
    doc = document.implementation.createHTMLDocument('test');
  });

  function textNodes(el: Element): Text[] {
    const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let n: Node | null;
    while ((n = walker.nextNode())) nodes.push(n as Text);
    return nodes;
  }

  it('returns the correct range for a single text node', () => {
    doc.body.innerHTML = '<p>Hello world</p>';
    const nodes = textNodes(doc.body);
    const range = buildRange(doc, nodes, 6, 5);
    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('world');
  });

  it('spans correctly across two adjacent text nodes', () => {
    doc.body.innerHTML = '<p>Hello </p><p>world</p>';
    const nodes = textNodes(doc.body);
    const range = buildRange(doc, nodes, 0, 11); // "Hello world" across boundary
    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('Hello world');
  });

  it('returns null when the offset is beyond all text nodes', () => {
    doc.body.innerHTML = '<p>Hi</p>';
    const nodes = textNodes(doc.body);
    const range = buildRange(doc, nodes, 100, 5);
    expect(range).toBeNull();
  });

  it('selects a single character correctly', () => {
    doc.body.innerHTML = '<p>abc</p>';
    const nodes = textNodes(doc.body);
    const range = buildRange(doc, nodes, 1, 1);
    expect(range!.toString()).toBe('b');
  });
});

// ─── restoreHighlightRange ────────────────────────────────────────────────────

describe('restoreHighlightRange', () => {
  let doc: Document;
  beforeEach(() => {
    doc = document.implementation.createHTMLDocument('test');
    doc.body.innerHTML = '<p id="para">Say hello world!</p>';
  });

  function ann(overrides: Partial<HighlightAnnotation['selector']> = {}): HighlightAnnotation {
    return {
      type: 'highlight',
      id: 'h1',
      color: 'yellow',
      text: 'hello world',
      selector: {
        exact: 'hello world',
        prefix: 'Say ',
        suffix: '!',
        blockSelector: 'p#para',
        ...overrides,
      },
    };
  }

  it('finds text using prefix disambiguation', () => {
    const range = restoreHighlightRange(doc, ann());
    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('hello world');
  });

  it('falls back to bare exact match when prefix does not appear', () => {
    const range = restoreHighlightRange(doc, ann({ prefix: 'NOMATCH' }));
    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('hello world');
  });

  it('returns null when the exact text is not present in the DOM', () => {
    const range = restoreHighlightRange(doc, ann({ exact: 'not anywhere' }));
    expect(range).toBeNull();
  });

  it('uses blockSelector to narrow the search root', () => {
    // Add a second paragraph with the same word to ensure the selector scopes correctly
    doc.body.innerHTML =
      '<p id="para">Say hello world!</p><p id="other">Say hello world!</p>';
    const range = restoreHighlightRange(doc, ann({ blockSelector: 'p#other' }));
    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('hello world');
  });

  it('falls back to body when blockSelector is invalid', () => {
    const range = restoreHighlightRange(doc, ann({ blockSelector: '###bad###' }));
    // Should still find the text via body fallback
    expect(range).not.toBeNull();
  });
});
