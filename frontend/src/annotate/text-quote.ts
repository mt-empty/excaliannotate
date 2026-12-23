import type { HighlightAnnotation } from '../services/schemas';

type Selector = HighlightAnnotation['selector'];

const CONTEXT_LENGTH = 32;

const BLOCK_TAGS = new Set([
  'P', 'DIV', 'ARTICLE', 'SECTION', 'MAIN', 'ASIDE',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'BLOCKQUOTE', 'TD', 'TH',
  'HEADER', 'FOOTER', 'BODY',
]);

/** Build a short but stable CSS selector for a block element. */
export function blockSelector(el: Element): string {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur.tagName !== 'HTML') {
    const { tagName, id }: Element = cur;
    let part = tagName.toLowerCase();
    if (id) {
      parts.unshift(`${part}#${escapeId(id)}`);
      return parts.join(' > ');
    }
    const siblings = Array.from(cur.parentElement?.children ?? []).filter(
      (c) => c.tagName === tagName,
    );
    if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
    parts.unshift(part);
    cur = cur.parentElement;
  }
  return parts.join(' > ');
}

/** Escape an id for use after `#`, including ids that start with a digit. */
function escapeId(id: string): string {
  return id
    .replace(/([^\w-])/g, '\\$1')
    .replace(/^(-?)(\d)/, (_, dash: string, digit: string) => `${dash}\\3${digit} `);
}

function textNodesIn(root: Element): Text[] {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let n: Node | null;
  while ((n = walker.nextNode())) nodes.push(n as Text);
  return nodes;
}

/** Construct a Range from a character offset within consecutive text nodes. */
export function buildRange(
  doc: Document,
  textNodes: Text[],
  startChar: number,
  length: number,
): Range | null {
  const range = doc.createRange();
  let pos = 0;
  let startSet = false;
  for (const node of textNodes) {
    const len = node.data.length;
    if (!startSet && pos + len > startChar) {
      range.setStart(node, startChar - pos);
      startSet = true;
    }
    if (startSet && pos + len >= startChar + length) {
      range.setEnd(node, startChar + length - pos);
      return range;
    }
    pos += len;
  }
  return null;
}

/** Describe a range by its text and surroundings, so it can be found again after a reload. */
export function describeRange(range: Range): Selector {
  const doc = range.startContainer.ownerDocument!;
  const ancestor = range.commonAncestorContainer;
  let block =
    ancestor.nodeType === Node.ELEMENT_NODE ? (ancestor as Element) : ancestor.parentElement;
  while (block && !BLOCK_TAGS.has(block.tagName)) block = block.parentElement;
  const root = block ?? doc.body;

  const before = doc.createRange();
  before.setStart(root, 0);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  const exact = range.toString();
  const text = textNodesIn(root).map((n) => n.data).join('');

  return {
    exact,
    prefix: text.slice(Math.max(0, start - CONTEXT_LENGTH), start),
    suffix: text.slice(start + exact.length, start + exact.length + CONTEXT_LENGTH),
    blockSelector: blockSelector(root),
  };
}

/** Find the text a selector describes, or null if it is no longer in the document. */
export function findRange(doc: Document, selector: Selector): Range | null {
  let block: Element | null = null;
  try {
    block = doc.querySelector(selector.blockSelector);
  } catch {
    // Not a valid selector; search the whole page
  }
  return (block && findIn(block, selector)) ?? findIn(doc.body, selector);
}

function findIn(root: Element, { exact, prefix, suffix }: Selector): Range | null {
  if (!exact) return null;
  const nodes = textNodesIn(root);
  const text = nodes.map((n) => n.data).join('');

  // The same words can appear more than once, so pick the closest surroundings.
  let best = -1;
  let bestScore = -1;
  for (let at = text.indexOf(exact); at !== -1; at = text.indexOf(exact, at + 1)) {
    const score =
      sharedEnd(text.slice(0, at), prefix) + sharedStart(text, at + exact.length, suffix);
    if (score > bestScore) {
      best = at;
      bestScore = score;
    }
  }
  return best === -1 ? null : buildRange(root.ownerDocument, nodes, best, exact.length);
}

function sharedEnd(text: string, prefix: string): number {
  let n = 0;
  while (n < prefix.length && text.at(-1 - n) === prefix.at(-1 - n)) n++;
  return n;
}

function sharedStart(text: string, from: number, suffix: string): number {
  let n = 0;
  while (n < suffix.length && text[from + n] === suffix[n]) n++;
  return n;
}
