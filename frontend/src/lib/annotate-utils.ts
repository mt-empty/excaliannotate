import type { HighlightAnnotation } from '../services/schemas';

export type { HighlightAnnotation } from '../services/schemas';

// ─── Tool mode ───────────────────────────────────────────────────────────────

export type ToolMode = 'read' | 'select' | 'highlight' | 'pen' | 'rect' | 'arrow' | 'erase';

// ─── CSS Highlight API types ──────────────────────────────────────────────────

export interface IframeHighlightObj {
  add: (r: Range) => void;
  delete: (r: Range) => boolean;
}
export type IframeHighlightCtor = new (...ranges: Range[]) => IframeHighlightObj;
export interface AnnotatorIframeWindow {
  Highlight: IframeHighlightCtor;
  CSS: { highlights: { set(k: string, h: IframeHighlightObj): void; get(k: string): IframeHighlightObj | undefined } };
}

// ─── Highlight colours ────────────────────────────────────────────────────────

export const HIGHLIGHT_COLORS = {
  yellow: 'rgba(255, 235, 59, 0.5)',
  green:  'rgba(105, 240, 174, 0.5)',
  pink:   'rgba(255, 128, 171, 0.5)',
} as const;

export type HighlightColor = keyof typeof HIGHLIGHT_COLORS;

export const HIGHLIGHT_CSS = Object.entries(HIGHLIGHT_COLORS)
  .map(([name, color]) => `::highlight(hl-${name}) { background-color: ${color}; color: inherit; }`)
  .join('\n');

// ─── Block tags ────────────────────────────────────────────────────────────────

export const BLOCK_TAGS = new Set([
  'P', 'DIV', 'ARTICLE', 'SECTION', 'MAIN', 'ASIDE',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'BLOCKQUOTE', 'TD', 'TH',
  'HEADER', 'FOOTER',
]);

// ─── Utilities ────────────────────────────────────────────────────────────────

/** Strip CSP <meta> tags so they don't block injected scripts/styles. */
export function stripCsp(html: string): string {
  return html.replace(
    /<meta[^>]+http-equiv=["']?content-security-policy["']?[^>]*>/gi,
    '',
  );
}

/** Fallback UUID – crypto.randomUUID() requires a secure context (HTTPS). */
export function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Walk up the DOM to build a short but stable CSS selector for a block element. */
export function blockSelector(el: Element): string {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur.tagName !== 'HTML') {
    let part = cur.tagName.toLowerCase();
    if (cur.id) {
      parts.unshift(`${part}#${cur.id.replace(/([^\w-])/g, '\\$1')}`);
      return parts.join(' > ');
    }
    const siblings = Array.from(cur.parentElement?.children ?? []).filter(
      (c) => c.tagName === cur!.tagName,
    );
    if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
    parts.unshift(part);
    cur = cur.parentElement;
  }
  return parts.join(' > ');
}

/** Construct a DOM Range from a flat text-node offset within a set of text nodes. */
export function buildRange(
  doc: Document,
  textNodes: Text[],
  startChar: number,
  length: number,
): Range | null {
  const range = doc.createRange();
  let pos = 0;
  let startSet = false;
  for (const tn of textNodes) {
    const len = tn.textContent?.length ?? 0;
    if (!startSet && pos + len > startChar) {
      range.setStart(tn, startChar - pos);
      startSet = true;
    }
    if (startSet && pos + len >= startChar + length) {
      range.setEnd(tn, startChar + length - pos);
      return range;
    }
    pos += len;
  }
  return null;
}

/** TextQuoteSelector restoration — find a saved highlight's text in the DOM. */
export function restoreHighlightRange(
  iframeDoc: Document,
  ann: HighlightAnnotation,
): Range | null {
  let root: Element = iframeDoc.body;
  try {
    root = iframeDoc.querySelector(ann.selector.blockSelector) ?? iframeDoc.body;
  } catch { /* ignore invalid selector */ }

  const walker = iframeDoc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let n: Node | null;
  while ((n = walker.nextNode())) textNodes.push(n as Text);

  const fullText = textNodes.map((t) => t.textContent ?? '').join('');

  const withPrefix = ann.selector.prefix + ann.selector.exact;
  let idx = fullText.indexOf(withPrefix);
  if (idx !== -1) {
    return buildRange(iframeDoc, textNodes, idx + ann.selector.prefix.length, ann.selector.exact.length);
  }

  idx = fullText.indexOf(ann.selector.exact);
  if (idx !== -1) return buildRange(iframeDoc, textNodes, idx, ann.selector.exact.length);

  return null;
}
