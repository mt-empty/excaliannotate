import Konva from 'konva';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Drawing } from '../annotate/drawing';
import { Highlights } from '../annotate/highlights';
import { History } from '../annotate/history';
import type { DrawingAnnotation, HighlightAnnotation } from '../services/schemas';

// jsdom has no canvas, layout or CSS highlights. These stubs are enough for the
// logic; how things look was checked in a real browser.
type FrameWindow = Window & typeof globalThis;
let frame: HTMLIFrameElement;
let win: FrameWindow;
let history: History;

beforeEach(() => {
  const noop = () => {};
  const getImageData = () => ({ data: new Uint8ClampedArray(400) });
  const context = new Proxy({}, { get: (_, key) => (key === 'getImageData' ? getImageData : noop), set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = noop;
      disconnect = noop;
    },
  );
  Element.prototype.setPointerCapture = noop;
  Element.prototype.releasePointerCapture = noop;
  Element.prototype.hasPointerCapture = () => false;

  frame = document.createElement('iframe');
  document.body.replaceChildren(frame);
  win = frame.contentWindow as FrameWindow;
  win.document.body.innerHTML = '<p>The quick brown fox</p>';
  win.document.elementFromPoint = () => null;
  Object.assign(win, {
    Highlight: class extends Set {
      constructor(...r: Range[]) {
        super(r);
      }
    },
  });
  Object.assign(win, { CSS: { highlights: new Map() } });
  history = new History();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const painted = () =>
  [...(win.CSS.highlights as unknown as Map<string, Set<Range>>)].map(
    ([name, ranges]) => `${name}: ${[...ranges].map(String).join()}`,
  );

function select(from: number, to: number) {
  const text = win.document.querySelector('p')!.firstChild!;
  win.getSelection()!.setBaseAndExtent(text, from, text, to);
}

const highlight = (exact: string): HighlightAnnotation => ({
  type: 'highlight',
  id: exact,
  color: 'green',
  text: exact,
  selector: { exact, prefix: '', suffix: '', blockSelector: 'body > p' },
});

describe('Highlights', () => {
  it('commits the selection in the active colour, undoably', () => {
    const highlights = new Highlights(win, history);
    highlights.color = 'pink';
    select(4, 9);
    highlights.commitSelection();
    expect(painted()).toEqual(['hl-pink: quick']);
    expect(highlights.toAnnotations()).toMatchObject([{ color: 'pink', text: 'quick' }]);
    expect(win.getSelection()!.isCollapsed).toBe(true);

    history.undo();
    expect(painted()).toEqual([]);
    expect(highlights.toAnnotations()).toEqual([]);
    history.redo();
    expect(painted()).toEqual(['hl-pink: quick']);
  });

  it('ignores an empty or blank selection', () => {
    const highlights = new Highlights(win, history);
    highlights.commitSelection();
    select(3, 4);
    highlights.commitSelection();
    expect(history.canUndo).toBe(false);
  });

  it('counts highlights it cannot find, and keeps them', () => {
    const highlights = new Highlights(win, history);
    const saved = [highlight('brown'), highlight('gone')];
    expect(highlights.load(saved)).toBe(1);
    expect(painted()).toEqual(['hl-green: brown']);
    expect(highlights.toAnnotations()).toEqual(saved);
  });

  it('erases the highlight under a point and restores it in place', () => {
    const highlights = new Highlights(win, history);
    const saved = [highlight('quick'), highlight('fox')];
    highlights.load(saved);
    win.Range.prototype.getClientRects = function () {
      const left = this.toString() === 'quick' ? 0 : 100;
      return [{ left, right: left + 50, top: 0, bottom: 20 }] as unknown as DOMRectList;
    };
    expect(highlights.eraseAt(75, 10)).toBeNull();
    const erased = highlights.eraseAt(10, 10)!;
    expect(highlights.toAnnotations()).toEqual([saved[1]]);
    erased.undo();
    expect(highlights.toAnnotations()).toEqual(saved);
  });
});

describe('Drawing', () => {
  const host = () => document.querySelector<HTMLElement>('.drawing')!;
  const pointer = (type: string, clientX: number, clientY: number) =>
    host().dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: 1, button: 0 }));
  const drag = (...points: [number, number][]) => {
    pointer('pointerdown', ...points[0]);
    for (const p of points.slice(1)) pointer('pointermove', ...p);
    pointer('pointerup', ...points.at(-1)!);
  };
  type Saved = { className: string; attrs: Record<string, unknown> };
  const shapes = (annotations: DrawingAnnotation[]): Saved[] =>
    annotations.flatMap((a) => JSON.parse(a.canvas).children[0].children);
  const create = (erase = () => null) => new Drawing(frame, history, erase);

  it('draws each shape as one undoable step', () => {
    const drawing = create();
    for (const tool of ['pen', 'rect', 'arrow'] as const) {
      drawing.setTool(tool);
      drag([50, 60], [30, 40], [10, 20]);
    }
    const saved = shapes(drawing.toAnnotations());
    expect(saved.map((s) => s.className)).toEqual(['Line', 'Rect', 'Arrow']);
    expect(saved[1].attrs).toMatchObject({ x: 10, y: 20, width: 40, height: 40 });
    expect(saved.every((s) => (s.attrs.opacity ?? 1) === 1)).toBe(true);
    history.undo();
    expect(shapes(drawing.toAnnotations())).toHaveLength(2);
    history.redo();
    expect(shapes(drawing.toAnnotations())).toHaveLength(3);
  });

  it('stores document coordinates when the page is scrolled', () => {
    const drawing = create();
    Object.assign(win, { scrollX: 0, scrollY: 500 });
    win.document.dispatchEvent(new Event('scroll'));
    drawing.setTool('rect');
    drag([10, 20], [50, 60]);
    const [annotation] = drawing.toAnnotations();
    expect(shapes([annotation])[0].attrs).toMatchObject({ x: 10, y: 520 });
    expect(JSON.parse(annotation.canvas).children[0].attrs).toEqual({});
  });

  it('leaves no trace of a cancelled shape or a stray click', () => {
    const drawing = create();
    drawing.setTool('rect');
    pointer('pointerdown', 10, 10);
    pointer('pointermove', 90, 90);
    expect(drawing.cancel()).toBe(true);
    pointer('pointerup', 90, 90);
    drag([10, 10], [11, 10]);
    expect(drawing.cancel()).toBe(false);
    expect(history.canUndo).toBe(false);
    expect(drawing.toAnnotations()).toEqual([]);
  });

  it('erases shapes and highlights in one stroke, as one step', () => {
    let isHighlighted = true;
    const drawing = new Drawing(frame, history, (x) => {
      if (x < 40 || !isHighlighted) return null;
      isHighlighted = false;
      return {
        undo: () => {
          isHighlighted = true;
        },
        redo: () => {
          isHighlighted = false;
        },
      };
    });
    drawing.setTool('rect');
    drag([0, 0], [50, 50]);
    drag([5, 5], [60, 60]);
    const before = drawing.toAnnotations();
    const layer = Konva.stages.at(-1)!.getLayers()[0];
    vi.spyOn(Konva.stages.at(-1)!, 'getIntersection').mockImplementation(
      () => (layer.getChildren()[0] as Konva.Shape) ?? null,
    );
    drawing.setTool('erase');
    drag([10, 10], [50, 10]);
    expect(drawing.toAnnotations()).toEqual([]);
    expect(isHighlighted).toBe(false);

    history.undo();
    expect(drawing.toAnnotations()).toEqual(before);
    expect(isHighlighted).toBe(true);
  });

  it('drops the selection box saved by the old frontend', () => {
    const canvas = JSON.stringify({
      className: 'Stage',
      attrs: { width: 1389, height: 2293 },
      children: [
        {
          className: 'Layer',
          attrs: {},
          children: [
            { className: 'Transformer', attrs: {} },
            { className: 'Line', attrs: { points: [1, 2, 3, 4], stroke: 'red' } },
          ],
        },
      ],
    });
    const drawing = create();
    expect(drawing.load([{ type: 'drawing', canvas }])).toBe(0);
    expect(shapes(drawing.toAnnotations()).map((s) => s.className)).toEqual(['Line']);
  });

  describe('on a page that scrolls inside a panel', () => {
    let panel: HTMLElement;
    beforeEach(() => {
      win.document.body.innerHTML = '<main style="overflow-y: auto"><p>text</p></main>';
      panel = win.document.querySelector('main')!;
      const size = (el: Element, name: string, value: number) =>
        Object.defineProperty(el, name, { value, configurable: true });
      size(panel, 'scrollHeight', 5000);
      size(panel, 'clientHeight', 600);
      panel.getBoundingClientRect = () => ({ left: 100, top: 50 }) as DOMRect;
      win.document.elementFromPoint = (x) => (x >= 100 ? panel.firstElementChild : null);
    });
    const topLevel = (a: DrawingAnnotation[]) => JSON.parse(a[0].canvas).children[0].children;

    it('ties shapes to the panel, and leaves others on the page', () => {
      const drawing = create();
      panel.scrollTop = 1000;
      drawing.setTool('rect');
      drag([10, 60], [40, 90]);
      drag([110, 60], [140, 90]);
      const [outside, group] = topLevel(drawing.toAnnotations());
      expect(outside.attrs).toMatchObject({ x: 10, y: 60 });
      expect(group.attrs).toEqual({ panel: 'body > main' });
      expect(group.children[0].attrs).toMatchObject({ x: 10, y: 1010 });

      history.undo();
      expect(topLevel(drawing.toAnnotations())).toHaveLength(1);
      history.redo();
      expect(topLevel(drawing.toAnnotations())[1].children).toHaveLength(1);
    });

    it('moves them as the panel scrolls, also after a reload', () => {
      const first = create();
      first.setTool('rect');
      drag([110, 60], [140, 90]);
      const saved = first.toAnnotations();
      first.destroy();

      const drawing = create();
      expect(drawing.load(saved)).toBe(0);
      const shape = Konva.stages.at(-1)!.findOne('Rect')!;
      expect(shape.getAbsolutePosition()).toEqual({ x: 110, y: 60 });
      panel.scrollTop = 40;
      panel.dispatchEvent(new Event('scroll')); // doesn't bubble
      expect(shape.getAbsolutePosition()).toEqual({ x: 110, y: 20 });
      expect(drawing.toAnnotations()).toEqual(saved);
    });

    it('keeps shapes whose panel is missing', () => {
      const first = create();
      first.setTool('rect');
      drag([110, 60], [140, 90]);
      const saved = first.toAnnotations();
      first.destroy();
      panel.remove();
      const drawing = create();
      drawing.load(saved);
      expect(drawing.toAnnotations()).toEqual(saved);
    });
  });

  it('keeps a drawing it cannot read', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken: DrawingAnnotation = { type: 'drawing', canvas: 'not json' };
    const drawing = create();
    expect(drawing.load([broken])).toBe(1);
    drawing.setTool('pen');
    drag([1, 1], [9, 9]);
    const saved = drawing.toAnnotations();
    expect(saved[0]).toEqual(broken);
    expect(shapes(saved.slice(1))).toHaveLength(1);
  });

  it('removes its canvas when destroyed', () => {
    const drawing = create();
    drawing.destroy();
    expect(host()).toBeNull();
  });
});
