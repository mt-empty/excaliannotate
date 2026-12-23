import Konva from 'konva';
import type { DrawingAnnotation } from '../services/schemas';
import { compose, type Command, type History } from './history';

export type CanvasTool = 'pen' | 'rect' | 'arrow' | 'erase';

export const STROKE_COLORS = {
  red: '#e53e3e',
  blue: '#2b6cb0',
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
 * Shapes always use the snapshot's document coordinates.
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
  private listeners = new AbortController();
  private resizeObserver: ResizeObserver;

  constructor(
    frame: HTMLIFrameElement,
    history: History,
    eraseHighlightAt: (x: number, y: number) => Command | null,
  ) {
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
    this.win.addEventListener('scroll', this.followScroll);
    this.resizeObserver = new ResizeObserver(() => this.fitToViewport());
    this.resizeObserver.observe(frame);
    // Also when the page grows, as a scrollbar may appear
    this.resizeObserver.observe(this.win.document.documentElement);
    this.fitToViewport();
    this.followScroll();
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
        const shapes = readShapes(annotation.canvas);
        if (shapes.length) this.layer.add(...shapes);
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
    if (!this.layer.hasChildren()) return this.unreadable;
    const layer: SerializedNode = this.layer.toObject();
    const canvas = JSON.stringify({
      className: 'Stage',
      attrs: {
        width: this.stage.width(),
        height: this.win.document.documentElement.scrollHeight,
      },
      // Drop the layer's attrs: its offset is just the current scroll position
      children: [{ ...layer, attrs: {} }],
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
    this.win.removeEventListener('scroll', this.followScroll);
    this.resizeObserver.disconnect();
    this.stage.destroy();
    this.host.remove();
  }

  private onDown(e: PointerEvent) {
    if (!this.tool || this.gesture || e.button !== 0) return;
    e.preventDefault();
    this.host.setPointerCapture(e.pointerId);
    const at = this.toDocument(e);
    this.gesture =
      this.tool === 'erase'
        ? this.startErasing(e.pointerId, at)
        : this.startShape(e.pointerId, this.tool, at);
    this.layer.batchDraw();
  }

  private onMove(e: PointerEvent) {
    if (this.gesture?.pointerId !== e.pointerId) return;
    this.gesture.move(this.toDocument(e));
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
    const { shape, move, isWorthKeeping } = createShape(tool, from, this.strokeColor);
    this.layer.add(shape);
    return {
      pointerId,
      move,
      finish: () => {
        if (!isWorthKeeping()) {
          shape.destroy();
          return null;
        }
        shape.opacity(1);
        return {
          undo: () => this.removeShape(shape),
          redo: () => this.insertShape(shape, this.layer.getChildren().length),
        };
      },
      cancel: () => shape.destroy(),
    };
  }

  private startErasing(pointerId: number, from: Point): Gesture {
    const erased: Command[] = [];
    let last = from;
    const eraseAt = (p: Point) => {
      const x = p.x - this.win.scrollX;
      const y = p.y - this.win.scrollY;
      const shape = this.stage.getIntersection({ x, y });
      if (shape) {
        const index = shape.zIndex();
        this.removeShape(shape);
        // Redraw now: the next hit test reads the canvas
        this.layer.draw();
        erased.push({
          undo: () => this.insertShape(shape, index),
          redo: () => this.removeShape(shape),
        });
      }
      const highlight = this.eraseHighlightAt(x, y);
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

  private insertShape(shape: Konva.Shape, index: number) {
    this.layer.add(shape);
    shape.zIndex(index);
    this.layer.batchDraw();
  }

  private removeShape(shape: Konva.Shape) {
    shape.remove(); // not destroy(): undo puts it back
    this.layer.batchDraw();
  }

  private toDocument(e: PointerEvent): Point {
    const { left, top } = this.host.getBoundingClientRect();
    return { x: e.clientX - left + this.win.scrollX, y: e.clientY - top + this.win.scrollY };
  }

  /** The canvas receives the wheel while a tool is active, so pass it on to the page. */
  private onWheel(e: WheelEvent) {
    if (e.ctrlKey) return; // browser zoom
    e.preventDefault();
    const unit =
      e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
      : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? this.host.clientHeight
      : 1;
    this.win.scrollBy({ left: e.deltaX * unit, top: e.deltaY * unit, behavior: 'instant' });
  }

  private followScroll = () => {
    this.layer.position({ x: -this.win.scrollX, y: -this.win.scrollY });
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

/** Read the shapes out of a saved Konva stage. */
function readShapes(canvas: string): Konva.Shape[] {
  const saved = JSON.parse(canvas) as SerializedNode;
  const layers = saved.className === 'Stage' ? (saved.children ?? []) : [saved];
  return layers
    .flatMap((layer) => layer.children ?? [])
    // The old frontend saved its selection box along with the drawing
    .filter((node) => node.className !== 'Transformer')
    .map((node) => Konva.Node.create(node) as Konva.Shape);
}
