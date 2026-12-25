import type { HighlightAnnotation } from '../services/schemas';
import type { Command, History } from './history';
import { describeRange, findRange } from './text-quote';

/** See-through, so that light text on a dark page stays readable. */
export const HIGHLIGHT_COLORS = {
  yellow: 'rgba(255, 206, 0, 0.55)',
  green: 'rgba(97, 220, 119, 0.55)',
  pink: 'rgba(255, 139, 180, 0.55)',
} as const;

export type HighlightColor = keyof typeof HIGHLIGHT_COLORS;

const registryName = (color: string) => `hl-${Object.hasOwn(HIGHLIGHT_COLORS, color) ? color : 'yellow'}`;

export const HIGHLIGHT_CSS = Object.entries(HIGHLIGHT_COLORS)
  .map(([name, color]) => `::highlight(hl-${name}) { background-color: ${color}; color: inherit; }`)
  .join('\n');

interface Entry {
  annotation: HighlightAnnotation;
  /** Null when the text could not be found; the annotation is still kept. */
  range: Range | null;
}

/** `crypto.randomUUID()` needs a secure context, which a LAN address is not. */
function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Text highlights in a snapshot, painted with the CSS Custom Highlight API. */
export class Highlights {
  color: HighlightColor = 'yellow';
  private entries: Entry[] = [];
  private win: Window & typeof globalThis;
  private history: History;

  constructor(win: Window & typeof globalThis, history: History) {
    this.win = win;
    this.history = history;
  }

  get isSupported(): boolean {
    return 'Highlight' in this.win && !!this.win.CSS && 'highlights' in this.win.CSS;
  }

  /** Show saved highlights. Returns how many could not be found in the page. */
  load(annotations: HighlightAnnotation[]): number {
    this.entries = annotations.map((annotation) => ({
      annotation,
      range: findRange(this.win.document, annotation.selector),
    }));
    this.paint();
    return this.entries.filter((e) => !e.range).length;
  }

  /** Highlight the selected text, if there is any. */
  commitSelection(color: HighlightColor = this.color) {
    const selection = this.win.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;
    const range = selection.getRangeAt(0).cloneRange();
    selection.removeAllRanges();
    if (!range.toString().trim()) return;

    const selector = describeRange(range);
    const entry: Entry = {
      range,
      annotation: {
        type: 'highlight',
        id: generateId(),
        color,
        text: selector.exact,
        selector,
      },
    };
    const add = () => this.insert(entry, this.entries.length);
    add();
    this.history.push({ undo: () => this.remove(entry), redo: add });
  }

  /** Remove the newest highlight under a viewport point. The caller records the command. */
  eraseAt(x: number, y: number): Command | null {
    const entry = [...this.entries]
      .reverse()
      .find(({ range }) =>
        Array.from(range?.getClientRects() ?? []).some(
          (r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom,
        ),
      );
    if (!entry) return null;
    const index = this.entries.indexOf(entry);
    this.remove(entry);
    return { undo: () => this.insert(entry, index), redo: () => this.remove(entry) };
  }

  toAnnotations(): HighlightAnnotation[] {
    return this.entries.map((e) => e.annotation);
  }

  private insert(entry: Entry, index: number) {
    this.entries.splice(index, 0, entry);
    this.paint();
  }

  private remove(entry: Entry) {
    this.entries = this.entries.filter((e) => e !== entry);
    this.paint();
  }

  private paint() {
    if (!this.isSupported) return;
    const { CSS, Highlight } = this.win;
    for (const color of Object.keys(HIGHLIGHT_COLORS)) {
      const name = registryName(color);
      const ranges = this.entries.flatMap((e) =>
        e.range && registryName(e.annotation.color) === name ? [e.range] : [],
      );
      if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges));
      else CSS.highlights.delete(name);
    }
  }
}
