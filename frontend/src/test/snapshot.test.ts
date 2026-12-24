import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareSnapshot, stripCsp } from '../annotate/snapshot';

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
    const html =
      '<meta charset="utf-8"><meta http-equiv="content-security-policy" content="x"><meta name="viewport" content="y">';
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

// ─── links ────────────────────────────────────────────────────────────────────

describe('snapshot links', () => {
  afterEach(() => vi.restoreAllMocks());

  function click(href: string, canFollow: boolean) {
    const doc = document.implementation.createHTMLDocument('test');
    doc.body.innerHTML = '<a><b>link</b></a><h2 id="part 2">Part 2</h2>';
    doc.querySelector('a')!.setAttribute('href', href);
    const scroll = vi.fn();
    doc.querySelector('h2')!.scrollIntoView = scroll;
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    prepareSnapshot(doc, 'https://example.com/post', () => canFollow);
    const event = new Event('click', { bubbles: true, cancelable: true });
    doc.querySelector('b')!.dispatchEvent(event);
    return { open, scroll, prevented: event.defaultPrevented };
  }

  it('opens links in a new tab, relative to the original page', () => {
    const { open, prevented } = click('/about', true);
    expect(prevented).toBe(true);
    expect(open).toHaveBeenCalledWith('https://example.com/about', '_blank', 'noopener,noreferrer');
  });

  it('scrolls to links within the page', () => {
    for (const href of ['#part%202', 'https://example.com/post#part%202']) {
      const { open, scroll } = click(href, true);
      expect(open).not.toHaveBeenCalled();
      expect(scroll).toHaveBeenCalledOnce();
    }
  });

  it('ignores links while annotating, and script links always', () => {
    for (const [href, canFollow] of [
      ['/about', false],
      ['javascript:alert(1)', true],
    ] as const) {
      const { open, prevented } = click(href, canFollow);
      expect(prevented).toBe(true);
      expect(open).not.toHaveBeenCalled();
    }
  });
});
