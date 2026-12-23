import { describe, it, expect, beforeEach } from 'vitest';
import { blockSelector, buildRange, describeRange, findRange } from '../annotate/text-quote';
import type { HighlightAnnotation } from '../services/schemas';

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

// ─── findRange ────────────────────────────────────────────────────────────────

type Selector = HighlightAnnotation['selector'];

describe('findRange', () => {
  let doc: Document;
  beforeEach(() => {
    doc = document.implementation.createHTMLDocument('test');
    doc.body.innerHTML = '<p id="para">Say hello world!</p>';
  });

  const selector = (overrides: Partial<Selector> = {}): Selector => ({
    exact: 'hello world',
    prefix: 'Say ',
    suffix: '!',
    blockSelector: 'p#para',
    ...overrides,
  });

  it('finds the text', () => {
    expect(findRange(doc, selector())!.toString()).toBe('hello world');
  });

  it('still finds it when the surroundings changed', () => {
    expect(findRange(doc, selector({ prefix: 'NOMATCH' }))!.toString()).toBe('hello world');
  });

  it('returns null when the text is gone', () => {
    expect(findRange(doc, selector({ exact: 'not anywhere' }))).toBeNull();
    expect(findRange(doc, selector({ exact: '' }))).toBeNull();
  });

  it('looks in the described block first', () => {
    doc.body.innerHTML = '<p id="para">Say hello world!</p><p id="other">Say hello world!</p>';
    const range = findRange(doc, selector({ blockSelector: 'p#other' }))!;
    expect(range.startContainer.parentElement!.id).toBe('other');
  });

  it('searches the page when the block is gone or its selector is invalid', () => {
    for (const blockSelector of ['p#gone', '###bad###', 'tr#47469310 > td']) {
      expect(findRange(doc, selector({ blockSelector }))!.toString()).toBe('hello world');
    }
  });

  it('uses the surroundings to pick between repeated words', () => {
    doc.body.innerHTML = '<p>one fish, two fish, red fish.</p>';
    const at = (prefix: string, suffix: string) =>
      findRange(doc, { exact: 'fish', prefix, suffix, blockSelector: 'body > p' })!.startOffset;
    expect(at('two ', '')).toBe(14);
    expect(at('', '.')).toBe(24);
  });
});

// ─── describeRange ────────────────────────────────────────────────────────────

describe('describeRange', () => {
  it('describes a range that findRange locates again', () => {
    const doc = document.implementation.createHTMLDocument('test');
    doc.body.innerHTML =
      '<article><p>The cat sat.</p><p>The <b>cat</b> ran. The cat hid.</p></article>';
    const range = doc.createRange();
    const cat = doc.querySelector('b')!.firstChild!;
    range.setStart(cat, 0);
    range.setEnd(cat, 3);

    const selector = describeRange(range);
    expect(selector).toEqual({
      exact: 'cat',
      prefix: 'The ',
      suffix: ' ran. The cat hid.',
      blockSelector: 'body > article > p:nth-of-type(2)',
    });
    expect(findRange(doc, selector)!.startContainer).toBe(cat);
  });

  it('handles ids that need escaping', () => {
    const doc = document.implementation.createHTMLDocument('test');
    doc.body.innerHTML = '<p id="47:a">hello</p>';
    const p = doc.querySelector('p')!;
    expect(doc.querySelector(blockSelector(p))).toBe(p);
  });
});
