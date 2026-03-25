import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import Konva from 'konva';
import { stripCsp, HIGHLIGHT_CSS } from '../lib/annotate-utils';
import type { HighlightAnnotation, DrawingAnnotation, GetSessionResponse } from '../services/schemas';

interface UseIframeAnnotatorParams {
  session: GetSessionResponse | null;
  /** Shared refs — created by the orchestrator, written here, read by useHighlightTools */
  iframeDocRef: RefObject<Document | null>;
  iframeWinRef: RefObject<Window | null>;
  onRestored: (highlights: HighlightAnnotation[], drawingShapeCount: number) => void;
  onSelectionChange: (range: Range | null) => void;
}

export function useIframeAnnotator({
  session,
  iframeDocRef,
  iframeWinRef,
  onRestored,
  onSelectionChange,
}: UseIframeAnnotatorParams) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [iframeReady, setIframeReady] = useState(false);
  const [konvaReady, setKonvaReady] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const highlightStyleRef = useRef<HTMLStyleElement | null>(null);
  const konvaStageRef = useRef<Konva.Stage | null>(null);
  const konvaLayerRef = useRef<Konva.Layer | null>(null);

  // Internal ref so handleIframeLoad ([] deps) can read the latest session
  const sessionRef = useRef<GetSessionResponse | null>(null);
  useEffect(() => { sessionRef.current = session; }, [session]);

  // Replaces the ad-hoc _removeSelectionListener DOM property
  const selectionCleanupRef = useRef<(() => void) | null>(null);

  // Generate blob URL when snapshot arrives; strip CSP, revoke on cleanup
  useEffect(() => {
    if (!session?.html_snapshot) return;
    const clean = stripCsp(session.html_snapshot);
    const blob = new Blob([clean], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    setIframeReady(false);
    setBlobUrl(url);
    return () => { URL.revokeObjectURL(url); };
  }, [session?.html_snapshot]);

  // Disconnect ResizeObserver on unmount
  useEffect(() => {
    return () => { resizeObserverRef.current?.disconnect(); };
  }, []);

  const handleIframeLoad = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument || !iframe?.contentWindow) return;

    const iframeDoc = iframe.contentDocument;
    const iframeWin = iframe.contentWindow;

    iframeDocRef.current = iframeDoc;
    iframeWinRef.current = iframeWin;

    // Grow iframe to its full document height so the outer page scrolls
    const updateHeight = () => {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      iframeRef.current!.style.height = `${doc.documentElement.scrollHeight}px`;
    };

    resizeObserverRef.current?.disconnect();
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(iframeDoc.documentElement);
    resizeObserverRef.current = observer;

    // Inject ::highlight() CSS rules into the iframe's <head>
    highlightStyleRef.current?.remove();
    const style = iframeDoc.createElement('style');
    style.textContent = HIGHLIGHT_CSS;
    iframeDoc.head.appendChild(style);
    highlightStyleRef.current = style;

    // Feature-detect CSS Highlight API
    const cssObj = (iframeWin as unknown as { CSS?: object }).CSS;
    if (!cssObj || !('highlights' in cssObj)) {
      console.warn('CSS Custom Highlight API not supported in this browser.');
    }

    // Listen for text selections inside the iframe
    const handleSelectionChange = () => {
      const sel = iframeWin.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        onSelectionChange(sel.getRangeAt(0).cloneRange());
      } else {
        onSelectionChange(null);
      }
    };

    // Use selectionCleanupRef instead of ad-hoc DOM property
    selectionCleanupRef.current?.();
    iframeDoc.addEventListener('selectionchange', handleSelectionChange);
    selectionCleanupRef.current = () =>
      iframeDoc.removeEventListener('selectionchange', handleSelectionChange);

    // Initialise Konva from parent frame using iframe's DOM element
    setKonvaReady(false);
    konvaStageRef.current?.destroy();

    const existingHost = iframeDoc.getElementById('__konva-host');
    existingHost?.remove();

    const host = iframeDoc.createElement('div');
    host.id = '__konva-host';
    host.style.cssText = [
      'position:absolute', 'top:0', 'left:0', 'width:100%',
      `height:${iframeDoc.documentElement.scrollHeight}px`,
      'pointer-events:none', 'z-index:9999',
    ].join(';');
    iframeDoc.body.appendChild(host);

    const stage = new Konva.Stage({
      container: host,
      width: iframeDoc.documentElement.scrollWidth,
      height: iframeDoc.documentElement.scrollHeight,
    });
    const layer = new Konva.Layer();
    stage.add(layer);

    konvaStageRef.current = stage;
    konvaLayerRef.current = layer;
    setKonvaReady(true);
    setIframeReady(true);

    // Sync tab title from iframe document
    const iframeTitle = iframeDoc.title;
    if (iframeTitle) document.title = `${iframeTitle} — Annotator`;

    // Restore saved annotations
    const saved = sessionRef.current?.annotations ?? [];
    const savedHighlights = saved.filter((a): a is HighlightAnnotation => a.type === 'highlight');
    const savedDrawing = saved.find((a): a is DrawingAnnotation => a.type === 'drawing');

    // Restore Konva drawing — extract layer children from saved stage JSON
    let restoredShapeCount = 0;
    if (savedDrawing) {
      try {
        const parsed = JSON.parse(savedDrawing.canvas) as {
          className?: string; children?: unknown[];
        };
        const layerData = parsed.className === 'Stage' ? parsed.children?.[0] : parsed;
        if (layerData) {
          const tempLayer = Konva.Node.create(layerData) as Konva.Layer;
          const children = tempLayer.getChildren().slice();
          children.forEach((child) => layer.add(child as Konva.Shape));
          layer.batchDraw();
          tempLayer.destroy();
          restoredShapeCount = children.length;
        }
      } catch (e) {
        console.warn('Failed to restore drawing:', e);
      }
    }

    // Notify orchestrator with restored data so hooks can sync their state
    onRestored(savedHighlights, restoredShapeCount);
  }, [onRestored, onSelectionChange]);

  return {
    blobUrl,
    iframeRef,
    konvaStageRef,
    konvaLayerRef,
    iframeReady,
    konvaReady,
    handleIframeLoad,
  };
}
