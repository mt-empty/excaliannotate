import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import Konva from 'konva';
import type { ToolMode } from '../lib/annotate-utils';

export type { ToolMode };

interface UseDrawingToolsParams {
  konvaStageRef: RefObject<Konva.Stage | null>;
  konvaLayerRef: RefObject<Konva.Layer | null>;
  iframeDocRef: RefObject<Document | null>;
  konvaReady: boolean;
  pushCommand: (cmd: { undo: () => void; redo: () => void }) => void;
}

type DrawState = 'idle' | 'dragging' | 'committed';

export function useDrawingTools({
  konvaStageRef,
  konvaLayerRef,
  iframeDocRef,
  konvaReady,
  pushCommand,
}: UseDrawingToolsParams) {
  const [mode, setMode] = useState<ToolMode>('select');
  const [drawState, setDrawState] = useState<DrawState>('idle');
  const [strokeColor, setStrokeColor] = useState('#e53e3e');
  const [drawingShapeCount, setDrawingShapeCount] = useState(0);

  const drawingRef = useRef<Konva.Line | Konva.Rect | Konva.Arrow | null>(null);
  const isDrawingRef = useRef(false);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const selectedShapeRef = useRef<Konva.Shape | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);

  const shapeCount = (layer: Konva.Layer) =>
    layer.getChildren().filter((n) => !(n instanceof Konva.Transformer)).length;

  const deselect = useCallback(() => {
    const layer = konvaLayerRef.current;
    const tr = transformerRef.current;
    if (!tr || !layer) return;
    selectedShapeRef.current = null;
    tr.nodes([]);
    layer.batchDraw();
  }, [konvaLayerRef]);

  const deleteSelected = useCallback(() => {
    const layer = konvaLayerRef.current;
    const shape = selectedShapeRef.current;
    if (!layer || !shape) return false;

    const prevIndex = shape.zIndex();
    shape.remove();
    deselect();
    layer.batchDraw();
    setDrawingShapeCount(layer.getChildren().filter((n) => !(n instanceof Konva.Transformer)).length);

    pushCommand({
      undo: () => {
        layer.add(shape);
        shape.zIndex(prevIndex);
        layer.batchDraw();
        setDrawingShapeCount(shapeCount(layer));
      },
      redo: () => {
        shape.remove();
        deselect();
        layer.batchDraw();
        setDrawingShapeCount(shapeCount(layer));
      },
    });

    return true;
  }, [deselect, konvaLayerRef, pushCommand]);

  const cancelDraw = () => {
    const layer = konvaLayerRef.current;
    const shape = drawingRef.current;
    if (!isDrawingRef.current || !shape || !layer) return false;

    isDrawingRef.current = false;
    drawingRef.current = null;
    shape.destroy();
    layer.batchDraw();
    setDrawState('idle');
    return true;
  };

  useEffect(() => {
    const stage = konvaStageRef.current;
    const layer = konvaLayerRef.current;
    const iframeDoc = iframeDocRef.current;
    const host = iframeDoc?.getElementById('__konva-host');
    if (!stage || !layer) return;

    const isDrawMode = mode === 'pen' || mode === 'rect' || mode === 'arrow';
    const needsPointerEvents = isDrawMode || mode === 'erase' || mode === 'select';
    if (host) host.style.pointerEvents = needsPointerEvents ? 'auto' : 'none';
    if (iframeDoc) {
      iframeDoc.body.style.userSelect = isDrawMode ? 'none' : '';
      iframeDoc.body.style.cursor = mode === 'highlight'
        ? 'text'
        : isDrawMode
          ? 'crosshair'
          : mode === 'erase'
            ? 'cell'
            : mode === 'select'
              ? 'pointer'
            : 'default';
    }
    if (host) {
      host.style.cursor = isDrawMode
        ? 'crosshair'
        : mode === 'erase'
          ? 'cell'
          : mode === 'select'
            ? 'pointer'
            : 'default';
    }

    if (!isDrawMode) return;

    const getPos = () => stage.getPointerPosition() ?? { x: 0, y: 0 };

    const onMouseDown = () => {
      isDrawingRef.current = true;
      setDrawState('dragging');
      const pos = getPos();
      originRef.current = pos;

      if (mode === 'pen') {
        const line = new Konva.Line({
          points: [pos.x, pos.y],
          stroke: strokeColor,
          strokeWidth: 3,
          hitStrokeWidth: 20,
          opacity: 0.5,
          tension: 0.4,
          lineCap: 'round',
          lineJoin: 'round',
          globalCompositeOperation: 'source-over',
        });
        layer.add(line);
        drawingRef.current = line;
      } else if (mode === 'rect') {
        const rect = new Konva.Rect({
          x: pos.x, y: pos.y, width: 0, height: 0,
          stroke: strokeColor, strokeWidth: 2, hitStrokeWidth: 20, fill: 'transparent', opacity: 0.5,
        });
        layer.add(rect);
        drawingRef.current = rect;
      } else if (mode === 'arrow') {
        const arrow = new Konva.Arrow({
          points: [pos.x, pos.y, pos.x, pos.y],
          stroke: strokeColor, strokeWidth: 2, hitStrokeWidth: 20, fill: strokeColor, opacity: 0.5,
          pointerLength: 10, pointerWidth: 8,
        });
        layer.add(arrow);
        drawingRef.current = arrow;
      }

      layer.batchDraw();
    };

    const onMouseMove = () => {
      if (!isDrawingRef.current || !drawingRef.current) return;
      const pos = getPos();
      const origin = originRef.current;

      if (mode === 'pen') {
        const line = drawingRef.current as Konva.Line;
        line.points([...line.points(), pos.x, pos.y]);
      } else if (mode === 'rect') {
        const rect = drawingRef.current as Konva.Rect;
        rect.setAttrs({
          x: Math.min(pos.x, origin.x),
          y: Math.min(pos.y, origin.y),
          width: Math.abs(pos.x - origin.x),
          height: Math.abs(pos.y - origin.y),
        });
      } else if (mode === 'arrow') {
        (drawingRef.current as Konva.Arrow).points([origin.x, origin.y, pos.x, pos.y]);
      }
      layer.batchDraw();
    };

    const onMouseUp = () => {
      isDrawingRef.current = false;
      const shape = drawingRef.current;
      drawingRef.current = null;
      if (shape) {
        shape.opacity(1);
        setDrawState('committed');

        const newCount = konvaLayerRef.current ? shapeCount(konvaLayerRef.current) : 1;
        setDrawingShapeCount(newCount);
        pushCommand({
          undo: () => {
            shape.remove();
            layer.batchDraw();
            setDrawingShapeCount(shapeCount(layer));
          },
          redo: () => {
            layer.add(shape);
            layer.batchDraw();
            setDrawingShapeCount(shapeCount(layer));
          },
        });
      }
      layer.batchDraw();
      setTimeout(() => setDrawState('idle'), 0);
    };

    stage.on('mousedown touchstart', onMouseDown);
    stage.on('mousemove touchmove', onMouseMove);
    stage.on('mouseup touchend', onMouseUp);

    return () => {
      stage.off('mousedown touchstart', onMouseDown);
      stage.off('mousemove touchmove', onMouseMove);
      stage.off('mouseup touchend', onMouseUp);
      if (host) host.style.pointerEvents = 'none';
      if (iframeDoc) {
        iframeDoc.body.style.userSelect = '';
        iframeDoc.body.style.cursor = '';
      }
      if (host) host.style.cursor = '';
    };
  }, [mode, strokeColor, konvaReady, konvaStageRef, konvaLayerRef, iframeDocRef, pushCommand]);

  // ── Selection effect (single-select) ─────────────────────────────────────
  useEffect(() => {
    const stage = konvaStageRef.current;
    const layer = konvaLayerRef.current;
    if (!stage || !layer || !konvaReady || mode !== 'select') {
      deselect();
      return;
    }

    if (!transformerRef.current) {
      const tr = new Konva.Transformer({
        resizeEnabled: false,
        rotateEnabled: false,
        borderDash: [4, 4],
      });
      layer.add(tr);
      transformerRef.current = tr;
    }

    const onStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
      const clicked = e.target;
      if (clicked === stage) {
        deselect();
        return;
      }
      if (!(clicked instanceof Konva.Shape) || clicked instanceof Konva.Transformer) {
        deselect();
        return;
      }

      selectedShapeRef.current = clicked;
      transformerRef.current?.nodes([clicked]);
      layer.batchDraw();
    };

    stage.on('click.select103', onStageClick);
    return () => {
      stage.off('click.select103', onStageClick);
      deselect();
    };
  }, [mode, konvaReady, konvaStageRef, konvaLayerRef, deselect]);

  // ── Erase effect ──────────────────────────────────────────────────────────
  useEffect(() => {
    const stage = konvaStageRef.current;
    const layer = konvaLayerRef.current;
    if (!stage || !layer || !konvaReady || mode !== 'erase') return;

    const isErasingRef = { current: false };
    const lastPosRef: { current: { x: number; y: number } | null } = { current: null };
    const STEP = 6; // px — interpolation step size

    const eraseAt = (x: number, y: number) => {
      const shape = stage.getIntersection({ x, y });
      if (!shape || shape instanceof Konva.Transformer) return;
      const prevIndex = shape.zIndex();
      shape.remove();
      layer.batchDraw();
      setDrawingShapeCount(shapeCount(layer));
      const captured = shape;
      pushCommand({
        undo: () => {
          layer.add(captured);
          captured.zIndex(prevIndex);
          layer.batchDraw();
          setDrawingShapeCount(shapeCount(layer));
        },
        redo: () => {
          captured.remove();
          layer.batchDraw();
          setDrawingShapeCount(shapeCount(layer));
        },
      });
    };

    const eraseSweep = (to: { x: number; y: number }) => {
      const from = lastPosRef.current;
      if (!from) { eraseAt(to.x, to.y); lastPosRef.current = to; return; }
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.max(1, Math.floor(dist / STEP));
      for (let i = 0; i <= steps; i++) {
        eraseAt(from.x + (dx * i) / steps, from.y + (dy * i) / steps);
      }
      lastPosRef.current = to;
    };

    const onMouseDown = () => {
      isErasingRef.current = true;
      lastPosRef.current = null;
      const pos = stage.getPointerPosition();
      if (pos) eraseSweep(pos);
    };
    const onMouseMove = () => {
      if (!isErasingRef.current) return;
      const pos = stage.getPointerPosition();
      if (pos) eraseSweep(pos);
    };
    const onMouseUp = () => { isErasingRef.current = false; lastPosRef.current = null; };

    stage.on('mousedown.erase', onMouseDown);
    stage.on('mousemove.erase', onMouseMove);
    stage.on('mouseup.erase',   onMouseUp);

    return () => {
      stage.off('mousedown.erase');
      stage.off('mousemove.erase');
      stage.off('mouseup.erase');
    };
  }, [mode, konvaReady, konvaStageRef, konvaLayerRef, pushCommand]);

  return {
    mode,
    setMode,
    drawState,
    strokeColor,
    setStrokeColor,
    drawingShapeCount,
    setDrawingShapeCount,
    cancelDraw,
    deleteSelected,
  };
}
