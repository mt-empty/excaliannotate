import Konva from 'konva';
import type { DrawingAnnotation } from '../services/schemas';
import { type Command, compose, type History } from './history';
import { blockSelector } from './text-quote';

export type CanvasTool = 'pen' | 'rect' | 'arrow' | 'erase';

export const STROKE_COLORS = {
  red: '#e03131',
  blue: '#3f6fe0',
  green: '#2f855a',
  black: '#2d2a26',
} as const;

const PREVIEW_OPACITY = 0.5;
/** Boxes and arrows smaller than this are treated as stray clicks. */
const MIN_SIZE = 3;
/** Gap between hit tests along an eraser stroke, so fast sweeps don't skip shapes. */
const ERASE_STEP = 6;

interface Point {
  x: number;
  y: number;
}

/** What a pointer drag is doing. `null` from `finish` means nothing worth recording. */
interface Gesture {
  pointerId: number;
  move: (to: Point) => void;
  finish: () => Command | null;
  cancel: () => void;
}

type ShapeParent = Konva.Layer | Konva.Group;

interface SerializedNode {
  className?: string;
  attrs?: Record<string, unknown>;
  children?: SerializedNode[];
}

/**
 * Drawings over a snapshot.
 *
 * The canvas lies over the iframe rather than inside it: the snapshot is
 * sandboxed without scripts, and browsers don't display a <canvas> there.
 *
 * It covers only the visible part of the page and shifts its layer as the page
 * scrolls, because a canvas as tall as a long page exceeds browser limits.
 * Shapes use the snapshot's document coordinates.
 *
 * Some pages scroll inside a panel instead. Shapes drawn on a large panel go in
 * a group that follows it, and use coordinates within the panel's content.
 */
export class Drawing {
  strokeColor: string = STROKE_COLORS.red;
  private tool: CanvasTool | null = null;
  private gesture: Gesture | null = null;
  /** Saved drawings that could not be read, kept so that saving doesn't lose them. */
  private unreadable: DrawingAnnotation[] = [];
  private frame: HTMLIFrameElement;
  private win: Window;
  private history: History;
  private eraseHighlightAt: (x: number, y: number) => Command | null;
  private host: HTMLDivElement;
  private stage: Konva.Stage;
  private layer = new Konva.Layer();
  private panels = new Map<Element, Konva.Group>();
  private listeners = new AbortController();
  private resizeObserver: ResizeObserver;

  constructor(frame: HTMLIFrameElement, history: History, eraseHighlightAt: (x: number, y: number) => Command | null) {
    this.frame = frame;
    this.win = frame.contentWindow!;
    this.history = history;
    this.eraseHighlightAt = eraseHighlightAt;

    this.host = document.createElement('div');
    this.host.className = 'drawing';
    frame.after(this.host);

    this.stage = new Konva.Stage({ container: this.host, width: 1, height: 1 });
    this.stage.add(this.layer);

    const { signal } = this.listeners;
    this.host.addEventListener('pointerdown', (e) => this.onDown(e), { signal });
    this.host.addEventListener('pointermove', (e) => this.onMove(e), { signal });
    this.host.addEventListener('pointerup', (e) => this.onUp(e), { signal });
    this.host.addEventListener('pointercancel', () => this.cancel(), { signal });
    this.host.addEventListener('wheel', (e) => this.onWheel(e), { signal });
    // Capturing, since scrolling a panel doesn't bubble
    this.win.document.addEventListener('scroll', this.followScroll, true);
    this.resizeObserver = new ResizeObserver(() => this.fitToViewport());
    this.resizeObserver.observe(frame);
    // Also when the page grows, as a scrollbar may appear
    this.resizeObserver.observe(this.win.document.documentElement);
    this.fitToViewport();
  }

  /** Choose what dragging does; `null` lets the page receive the pointer instead. */
  setTool(tool: CanvasTool | null) {
    this.cancel();
    this.tool = tool;
    this.host.style.pointerEvents = tool ? 'auto' : 'none';
    this.host.style.cursor = tool === 'erase' ? 'cell' : 'crosshair';
  }

  /** Show saved drawings. Returns how many could not be read. */
  load(annotations: DrawingAnnotation[]): number {
    for (const annotation of annotations) {
      try {
        for (const { panel, shapes } of readShapes(annotation.canvas)) {
          this.savedParent(panel).add(...shapes);
        }
      } catch (e) {
        console.warn('Could not read a saved drawing', e);
        this.unreadable.push(annotation);
      }
    }
    this.layer.batchDraw();
    return this.unreadable.length;
  }

  toAnnotations(): DrawingAnnotation[] {
    this.cancel(); // a half-drawn shape isn't part of the drawing yet
    const layer: SerializedNode = this.layer.toObject();
    // Keep what a panel is, not where it happens to be scrolled to
    const children = (layer.children ?? []).flatMap((node) => {
      const panel = node.attrs?.panel;
      if (!panel) return [node];
      return node.children?.length ? [{ ...node, attrs: { panel } }] : [];
    });
    if (!children.length) return this.unreadable;
    const canvas = JSON.stringify({
      className: 'Stage',
      attrs: {
        width: this.stage.width(),
        height: this.win.document.documentElement.scrollHeight,
      },
      // Drop the layer's attrs: its offset is just the current scroll position
      children: [{ ...layer, attrs: {}, children }],
    });
    return [...this.unreadable, { type: 'drawing', canvas }];
  }

  /** Abandon the drag in progress. Returns false if there wasn't one. */
  cancel(): boolean {
    const { gesture } = this;
    if (!gesture) return false;
    this.gesture = null;
    if (this.host.hasPointerCapture(gesture.pointerId)) {
      this.host.releasePointerCapture(gesture.pointerId);
    }
    gesture.cancel();
    this.layer.batchDraw();
    return true;
  }

  destroy() {
    this.gesture = null;
    this.listeners.abort();
    this.win.document.removeEventListener('scroll', this.followScroll, true);
    this.resizeObserver.disconnect();
    this.stage.destroy();
    this.host.remove();
  }

  private onDown(e: PointerEvent) {
    if (!this.tool || this.gesture || e.button !== 0) return;
    e.preventDefault();
    this.host.setPointerCapture(e.pointerId);
    this.followScroll(); // the page may have shifted without scrolling
    const at = this.toViewport(e);
    this.gesture =
      this.tool === 'erase' ? this.startErasing(e.pointerId, at) : this.startShape(e.pointerId, this.tool, at);
    this.layer.batchDraw();
  }

  private onMove(e: PointerEvent) {
    if (this.gesture?.pointerId !== e.pointerId) return;
    this.gesture.move(this.toViewport(e));
    this.layer.batchDraw();
  }

  private onUp(e: PointerEvent) {
    const { gesture } = this;
    if (gesture?.pointerId !== e.pointerId) return;
    this.gesture = null;
    const command = gesture.finish();
    this.layer.batchDraw();
    if (command) this.history.push(command);
  }

  private startShape(pointerId: number, tool: Exclude<CanvasTool, 'erase'>, from: Point): Gesture {
    const parent = this.parentAt(from);
    const toParent = (p: Point): Point => {
      const origin = parent.getAbsolutePosition();
      return { x: p.x - origin.x, y: p.y - origin.y };
    };
    const { shape, move, isWorthKeeping } = createShape(tool, toParent(from), this.strokeColor);
    parent.add(shape);
    return {
      pointerId,
      move: (to) => move(toParent(to)),
      finish: () => {
        if (!isWorthKeeping()) {
          shape.destroy();
          return null;
        }
        shape.opacity(1);
        return {
          undo: () => this.removeShape(shape),
          redo: () => this.insertShape(shape, parent, parent.getChildren().length),
        };
      },
      cancel: () => shape.destroy(),
    };
  }

  private startErasing(pointerId: number, from: Point): Gesture {
    const erased: Command[] = [];
    let last = from;
    const eraseAt = (p: Point) => {
      const shape = this.stage.getIntersection(p);
      if (shape) {
        const index = shape.zIndex();
        const parent = shape.getParent() as ShapeParent;
        this.removeShape(shape);
        // Redraw now: the next hit test reads the canvas
        this.layer.draw();
        erased.push({
          undo: () => this.insertShape(shape, parent, index),
          redo: () => this.removeShape(shape),
        });
      }
      const highlight = this.eraseHighlightAt(p.x, p.y);
      if (highlight) erased.push(highlight);
    };
    eraseAt(from);
    return {
      pointerId,
      move: (to) => {
        const steps = Math.max(1, Math.ceil(Math.hypot(to.x - last.x, to.y - last.y) / ERASE_STEP));
        for (let i = 1; i <= steps; i++) {
          eraseAt({
            x: last.x + ((to.x - last.x) * i) / steps,
            y: last.y + ((to.y - last.y) * i) / steps,
          });
        }
        last = to;
      },
      finish: () => (erased.length ? compose(erased) : null),
      cancel: () => compose(erased).undo(),
    };
  }

  private insertShape(shape: Konva.Shape, parent: ShapeParent, index: number) {
    parent.add(shape);
    shape.zIndex(index);
    this.layer.batchDraw();
  }

  private removeShape(shape: Konva.Shape) {
    shape.remove(); // not destroy(): undo puts it back
    this.layer.batchDraw();
  }

  /** Where the pointer is within the visible part of the snapshot. */
  private toViewport(e: MouseEvent): Point {
    const { left, top } = this.host.getBoundingClientRect();
    return { x: e.clientX - left, y: e.clientY - top };
  }

  /** Elements under a point that scroll separately from the page, innermost first. */
  private scrollersAt({ x, y }: Point): Element[] {
    const doc = this.win.document;
    const found: Element[] = [];
    for (let el = doc.elementFromPoint(x, y); el; el = el.parentElement) {
      if (this.scrolls(el, 'Y') || this.scrolls(el, 'X')) found.push(el);
    }
    return found;
  }

  private scrolls(el: Element, axis: 'X' | 'Y'): boolean {
    const { documentElement, body, scrollingElement } = this.win.document;
    if (el === documentElement || el === scrollingElement) return false;
    // <body> lends its overflow to the page unless <html> sets its own
    const html = this.win.getComputedStyle(documentElement);
    if (el === body && html.overflowX === 'visible' && html.overflowY === 'visible') return false;
    const overflow = this.win.getComputedStyle(el)[`overflow${axis}`];
    if (overflow !== 'auto' && overflow !== 'scroll') return false;
    return axis === 'Y' ? el.scrollHeight > el.clientHeight : el.scrollWidth > el.clientWidth;
  }

  /** What a shape started at this point should move with. */
  private parentAt(p: Point): ShapeParent {
    // Not small ones such as code samples: a shape around them belongs to the page
    const panel = this.scrollersAt(p).find(
      (el) => this.scrolls(el, 'Y') && el.clientHeight >= this.host.clientHeight / 2,
    );
    return panel ? this.panelGroup(panel) : this.layer;
  }

  private savedParent(selector: string | null): ShapeParent {
    if (!selector) return this.layer;
    const panel = this.win.document.querySelector(selector);
    if (panel) return this.panelGroup(panel);
    const group = new Konva.Group({ panel: selector });
    this.layer.add(group);
    return group;
  }

  private panelGroup(panel: Element): Konva.Group {
    let group = this.panels.get(panel);
    if (!group) {
      group = new Konva.Group({ panel: blockSelector(panel) });
      this.layer.add(group);
      this.panels.set(panel, group);
      this.followScroll();
    }
    return group;
  }

  /** The canvas receives the wheel while a tool is active, so pass it on to the page. */
  private onWheel(e: WheelEvent) {
    if (e.ctrlKey) return; // browser zoom
    e.preventDefault();
    const unit =
      e.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 16
        : e.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? this.host.clientHeight
          : 1;
    const by: ScrollToOptions = { left: e.deltaX * unit, top: e.deltaY * unit, behavior: 'instant' };
    for (const el of this.scrollersAt(this.toViewport(e))) {
      const { scrollLeft, scrollTop } = el;
      el.scrollBy(by);
      if (el.scrollLeft !== scrollLeft || el.scrollTop !== scrollTop) return;
    }
    this.win.scrollBy(by);
  }

  private followScroll = () => {
    const { scrollX, scrollY } = this.win;
    this.layer.position({ x: -scrollX, y: -scrollY });
    for (const [panel, group] of this.panels) {
      const { left, top } = panel.getBoundingClientRect();
      group.position({
        x: left + panel.clientLeft - panel.scrollLeft + scrollX,
        y: top + panel.clientTop - panel.scrollTop + scrollY,
      });
      // Hide what has scrolled out of the panel, but let shapes reach past its sides
      group.clip({ x: -1e5, width: 2e5, y: panel.scrollTop, height: panel.clientHeight });
    }
    this.layer.batchDraw();
  };

  private fitToViewport() {
    const { frame, host } = this;
    // The scrolling element's client size is the visible area, minus scrollbars
    const doc = this.win.document;
    const { clientWidth: width, clientHeight: height } = doc.scrollingElement ?? doc.documentElement;
    host.style.left = `${frame.offsetLeft + frame.clientLeft}px`;
    host.style.top = `${frame.offsetTop + frame.clientTop}px`;
    host.style.width = `${width}px`;
    host.style.height = `${height}px`;
    this.stage.size({ width, height });
    this.followScroll();
  }
}

function createShape(tool: Exclude<CanvasTool, 'erase'>, from: Point, stroke: string) {
  // The wide hit area makes thin lines easy to erase
  const common = { stroke, hitStrokeWidth: 20, opacity: PREVIEW_OPACITY };
  let to = from;
  const isWorthKeeping = () => Math.hypot(to.x - from.x, to.y - from.y) >= MIN_SIZE;

  if (tool === 'pen') {
    const points = [from.x, from.y, from.x + 0.1, from.y]; // so a tap leaves a dot
    const shape = new Konva.Line({
      ...common,
      points,
      strokeWidth: 3,
      tension: 0.4,
      lineCap: 'round',
      lineJoin: 'round',
    });
    const move = (p: Point) => {
      points.push(p.x, p.y);
      shape.points([...points]);
    };
    return { shape, move, isWorthKeeping: () => true };
  }

  if (tool === 'rect') {
    const shape = new Konva.Rect({ ...common, ...from, width: 0, height: 0, strokeWidth: 2 });
    const move = (p: Point) => {
      to = p;
      shape.setAttrs({
        x: Math.min(p.x, from.x),
        y: Math.min(p.y, from.y),
        width: Math.abs(p.x - from.x),
        height: Math.abs(p.y - from.y),
      });
    };
    return { shape, move, isWorthKeeping };
  }

  const shape = new Konva.Arrow({
    ...common,
    points: [from.x, from.y, from.x, from.y],
    strokeWidth: 2,
    fill: stroke,
    pointerLength: 10,
    pointerWidth: 8,
  });
  const move = (p: Point) => {
    to = p;
    shape.points([from.x, from.y, p.x, p.y]);
  };
  return { shape, move, isWorthKeeping };
}

interface SavedShapes {
  /** Selector for the panel these move with, or null for the page itself. */
  panel: string | null;
  shapes: Konva.Shape[];
}

/** Read the shapes out of a saved Konva stage. */
function readShapes(canvas: string): SavedShapes[] {
  const saved = JSON.parse(canvas) as SerializedNode;
  const layers = saved.className === 'Stage' ? (saved.children ?? []) : [saved];
  const create = (node: SerializedNode) => Konva.Node.create(node) as Konva.Shape;
  return (
    layers
      .flatMap((layer) => layer.children ?? [])
      // The old frontend saved its selection box along with the drawing
      .filter((node) => node.className !== 'Transformer')
      .map((node) =>
        typeof node.attrs?.panel === 'string'
          ? { panel: node.attrs.panel, shapes: (node.children ?? []).map(create) }
          : { panel: null, shapes: [create(node)] },
      )
  );
}
