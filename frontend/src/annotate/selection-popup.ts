import { h } from '../lib/dom';
import { HIGHLIGHT_COLORS, type HighlightColor } from './highlights';

const GAP = 14;

interface Anchor {
  range: Range;
  /** Where the pointer was released, measured from the top of the selection; null if none was used. */
  offset: number | null;
  side: 'left' | 'right';
}

/**
 * Highlight colours for the selected text.
 *
 * It sits beside the page, level with the text, so that it never covers what is
 * being read. Without room there it is docked at the bottom of the window.
 */
export class SelectionPopup {
  readonly element: HTMLElement;
  private frame: HTMLIFrameElement;
  /** The panel in the left margin, which the popup must stay clear of. */
  private panel: HTMLElement;
  /** Messages at the top of the right margin, which must stay readable. */
  private notice: HTMLElement;
  private anchor: Anchor | null = null;

  constructor(
    frame: HTMLIFrameElement,
    panel: HTMLElement,
    notice: HTMLElement,
    onPick: (color: HighlightColor) => void,
  ) {
    this.frame = frame;
    this.panel = panel;
    this.notice = notice;
    this.element = h('div', {
      class: 'selection-popup chip',
      role: 'group',
      'aria-label': 'Highlight the selected text',
      hidden: true,
    });
    for (const [name, color] of Object.entries(HIGHLIGHT_COLORS)) {
      const button = h('button', { type: 'button', title: `Highlight ${name}`, 'aria-label': `Highlight ${name}` });
      button.style.setProperty('--swatch', color);
      button.addEventListener('click', () => onPick(name as HighlightColor));
      this.element.append(button);
    }
  }

  get isOpen(): boolean {
    return this.anchor !== null;
  }

  /** Offer to highlight the selected text, if there is any. The pointer is in the snapshot's coordinates. */
  open(pointer?: { x: number; y: number }) {
    const selection = this.frame.contentWindow?.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) return this.close();
    const range = selection.getRangeAt(0).cloneRange();
    this.anchor = {
      range,
      offset: pointer ? pointer.y - range.getBoundingClientRect().top : null,
      side: pointer && pointer.x < this.frame.clientWidth / 2 ? 'left' : 'right',
    };
    this.element.hidden = false;
    this.place();
  }

  close() {
    this.anchor = null;
    this.element.hidden = true;
  }

  /** Follow the text after scrolling or resizing, and stay clear of the notice. */
  place() {
    if (!this.anchor) return;
    const { element, anchor } = this;
    const page = this.frame.getBoundingClientRect();
    const text = anchor.range.getBoundingClientRect();
    // The part of the selection that is in view; the pointer may have been released outside it
    const top = Math.max(0, text.top);
    const bottom = Math.min(page.height, text.bottom);
    element.style.visibility = top > bottom ? 'hidden' : '';
    const y = anchor.offset === null ? (top + bottom) / 2 : Math.max(top, Math.min(text.top + anchor.offset, bottom));

    const { offsetWidth: width, offsetHeight: height } = element;
    const needed = width + 2 * GAP;
    const hasRoom = {
      left: page.left - this.panel.getBoundingClientRect().right >= needed,
      right: window.innerWidth - page.right >= needed,
    };
    const other = anchor.side === 'left' ? 'right' : 'left';
    const side = hasRoom[anchor.side] ? anchor.side : hasRoom[other] ? other : null;
    element.classList.toggle('docked', !side);
    if (!side) {
      element.style.left = element.style.top = '';
      return;
    }
    const highest =
      side === 'right' && this.notice.textContent
        ? Math.max(page.top, this.notice.getBoundingClientRect().bottom + GAP)
        : page.top;
    element.style.left = `${side === 'right' ? page.right + GAP : page.left - GAP - width}px`;
    element.style.top = `${Math.max(highest, Math.min(page.top + y - height / 2, window.innerHeight - height - GAP))}px`;
  }
}
