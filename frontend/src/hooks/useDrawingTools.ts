import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import Konva from 'konva';
import type { ToolMode } from '../lib/annotate-utils';

export type { ToolMode };

interface UseDrawingToolsParams {
  konvaStageRef: RefObject<Konva.Stage | null>;
  konvaLayerRef: RefObject<Konva.Layer | null>;
  iframeDocRef: RefObject<Document | null>;
  konvaReady: boolean;
  pushUndo: (fn: () => void) => void;
}

export function useDrawingTools({
  konvaStageRef,
  konvaLayerRef,
  iframeDocRef,
  konvaReady,
  pushUndo,
}: UseDrawingToolsParams) {
  const [mode, setMode] = useState<ToolMode>('read');
  const [strokeColor, setStrokeColor] = useState('#e53e3e');
  const [drawingShapeCount, setDrawingShapeCount] = useState(0);

  const drawingRef = useRef<Konva.Line | Konva.Rect | Konva.Arrow | null>(null);
  const isDrawingRef = useRef(false);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const stage = konvaStageRef.current;
    const layer = konvaLayerRef.current;
    const host = iframeDocRef.current?.getElementById('__konva-host');
    if (!stage || !layer) return;

    const isDrawMode = mode === 'pen' || mode === 'rect' || mode === 'arrow';
    if (host) host.style.pointerEvents = isDrawMode ? 'auto' : 'none';
    if (iframeDocRef.current) {
      iframeDocRef.current.body.style.userSelect = isDrawMode ? 'none' : '';
    }

    if (!isDrawMode) return;

    const getPos = () => stage.getPointerPosition() ?? { x: 0, y: 0 };

    const onMouseDown = () => {
      isDrawingRef.current = true;
      const pos = getPos();
      originRef.current = pos;

      if (mode === 'pen') {
        const line = new Konva.Line({
          points: [pos.x, pos.y],
          stroke: strokeColor,
          strokeWidth: 3,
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
          stroke: strokeColor, strokeWidth: 2, fill: 'transparent',
        });
        layer.add(rect);
        drawingRef.current = rect;
      } else if (mode === 'arrow') {
        const arrow = new Konva.Arrow({
          points: [pos.x, pos.y, pos.x, pos.y],
          stroke: strokeColor, strokeWidth: 2, fill: strokeColor,
          pointerLength: 10, pointerWidth: 8,
        });
        layer.add(arrow);
        drawingRef.current = arrow;
      }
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
      layer.batchDraw();
      if (shape) {
        const newCount = konvaLayerRef.current?.getChildren().length ?? 1;
        setDrawingShapeCount(newCount);
        pushUndo(() => {
          shape.destroy();
          layer.batchDraw();
          setDrawingShapeCount((c) => Math.max(0, c - 1));
        });
      }
    };

    stage.on('mousedown touchstart', onMouseDown);
    stage.on('mousemove touchmove', onMouseMove);
    stage.on('mouseup touchend', onMouseUp);

    return () => {
      stage.off('mousedown touchstart', onMouseDown);
      stage.off('mousemove touchmove', onMouseMove);
      stage.off('mouseup touchend', onMouseUp);
      if (host) host.style.pointerEvents = 'none';
      if (iframeDocRef.current) iframeDocRef.current.body.style.userSelect = '';
    };
  }, [mode, strokeColor, konvaReady, konvaStageRef, konvaLayerRef, iframeDocRef, pushUndo]);

  return {
    mode,
    setMode,
    strokeColor,
    setStrokeColor,
    drawingShapeCount,
    setDrawingShapeCount,
  };
}
