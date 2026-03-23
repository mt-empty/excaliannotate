import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Konva from 'konva';
import { apiClient, type GetSessionResponse, type Annotation, type HighlightAnnotation, type DrawingAnnotation } from '../services/api';

type ToolMode = 'read' | 'highlight' | 'pen' | 'rect' | 'arrow';

// Strip CSP <meta> tags so they don't block our injected scripts/styles
function stripCsp(html: string): string {
  return html.replace(
    /<meta[^>]+http-equiv=["']?content-security-policy["']?[^>]*>/gi,
    ''
  );
}

// Fallback UUID – crypto.randomUUID() requires a secure context (HTTPS)
function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// Typed handle for the CSS Highlight API inside the iframe
interface IframeHighlightObj { add: (r: Range) => void; delete: (r: Range) => boolean }
type IframeHighlightCtor = new (...ranges: Range[]) => IframeHighlightObj;
interface AnnotatorIframeWindow {
  Highlight: IframeHighlightCtor;
  CSS: { highlights: { set(k: string, h: IframeHighlightObj): void; get(k: string): IframeHighlightObj | undefined } };
}

// Walk up the DOM to build a short but stable CSS selector for a block element
function blockSelector(el: Element): string {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur.tagName !== 'HTML') {
    let part = cur.tagName.toLowerCase();
    if (cur.id) {
      // IDs are unique — stop here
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

const BLOCK_TAGS = new Set(['P','DIV','ARTICLE','SECTION','MAIN','ASIDE',
  'H1','H2','H3','H4','H5','H6','LI','BLOCKQUOTE','TD','TH','HEADER','FOOTER']);

// Phase 3.11: TextQuoteSelector restoration — find a saved highlight's text in the DOM
function buildRange(doc: Document, textNodes: Text[], startChar: number, length: number): Range | null {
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

function restoreHighlightRange(
  iframeDoc: Document,
  ann: HighlightAnnotation,
): Range | null {
  // Narrow search to block ancestor when possible
  let root: Element = iframeDoc.body;
  try {
    root = iframeDoc.querySelector(ann.selector.blockSelector) ?? iframeDoc.body;
  } catch { /* ignore invalid selector */ }

  const walker = iframeDoc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let n: Node | null;
  while ((n = walker.nextNode())) textNodes.push(n as Text);

  const fullText = textNodes.map(t => t.textContent ?? '').join('');

  // Try with prefix for disambiguation first
  const withPrefix = ann.selector.prefix + ann.selector.exact;
  let idx = fullText.indexOf(withPrefix);
  if (idx !== -1) return buildRange(iframeDoc, textNodes, idx + ann.selector.prefix.length, ann.selector.exact.length);

  // Fallback: bare exact match
  idx = fullText.indexOf(ann.selector.exact);
  if (idx !== -1) return buildRange(iframeDoc, textNodes, idx, ann.selector.exact.length);

  return null;
}

// Phase 3.3: color palette for ::highlight() rules
const HIGHLIGHT_COLORS = {
  yellow: 'rgba(255, 235, 59, 0.5)',
  green:  'rgba(105, 240, 174, 0.5)',
  pink:   'rgba(255, 128, 171, 0.5)',
} as const;

type HighlightColor = keyof typeof HIGHLIGHT_COLORS;

const HIGHLIGHT_CSS = Object.entries(HIGHLIGHT_COLORS)
  .map(([name, color]) => `::highlight(hl-${name}) { background-color: ${color}; color: inherit; }`)
  .join('\n');

export default function AnnotatePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [session, setSession] = useState<GetSessionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Phase 3.1: blob URL for the iframe src
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  // Phase 3.2: refs to iframe context — populated after onLoad
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const iframeDocRef = useRef<Document | null>(null);
  const iframeWinRef = useRef<Window | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  // Phase 3.3: ref to the injected highlight <style> tag so we can replace it on reload
  const highlightStyleRef = useRef<HTMLStyleElement | null>(null);

  // Phase 3.4: pending text selection state
  const pendingRangeRef = useRef<Range | null>(null);
  const [hasPendingSelection, setHasPendingSelection] = useState(false);
  const [activeColor, setActiveColor] = useState<HighlightColor>('yellow');

  // Phase 3.5: committed highlights
  const [highlights, setHighlights] = useState<HighlightAnnotation[]>([]);
  // One live Highlight object per color (accumulates ranges)
  const liveHighlightsRef = useRef<Map<string, IframeHighlightObj>>(new Map());

  // Phase 3.11: stable ref to session so handleIframeLoad ([] deps) can read latest value
  const sessionRef = useRef<typeof session>(null);

  // Phase 3.6: Konva stage/layer — initialised from parent frame into the iframe's DOM
  const konvaStageRef = useRef<Konva.Stage | null>(null);
  const konvaLayerRef = useRef<Konva.Layer | null>(null);
  const [konvaReady, setKonvaReady] = useState(false);

  // Phase 3.10: save feedback
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Phase 3.13: iframe render state + drawing shape count for badge + help popover
  const [iframeReady, setIframeReady] = useState(false);
  const [drawingShapeCount, setDrawingShapeCount] = useState(0);
  const [showHelp, setShowHelp] = useState(false);

  // Phase 3.7/3.8: drawing mode + active stroke color
  const [mode, setMode] = useState<ToolMode>('read');
  const [strokeColor, setStrokeColor] = useState('#e53e3e'); // red default
  const drawingRef = useRef<Konva.Line | Konva.Rect | Konva.Arrow | null>(null);
  const isDrawingRef = useRef(false);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Phase 3.9: undo stack — each entry reverts one action
  const undoStack = useRef<Array<() => void>>([]);

  // Phase 3.7/3.8: attach drawing event listeners to Konva stage when in draw mode
  useEffect(() => {
    const stage = konvaStageRef.current;
    const layer = konvaLayerRef.current;
    const host = iframeDocRef.current?.getElementById('__konva-host');
    if (!stage || !layer) return;

    // Toggle pointer-events on the canvas host and text selection on iframe body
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
        const newCount = (konvaLayerRef.current?.getChildren().length ?? 1);
        setDrawingShapeCount(newCount);
        undoStack.current.push(() => {
          shape.destroy();
          layer.batchDraw();
          setDrawingShapeCount(c => Math.max(0, c - 1));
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
  }, [mode, strokeColor, konvaReady]);

  // Phase 3.9: keyboard shortcuts + Ctrl/Cmd+Z undo
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        undoStack.current.pop()?.();
        return;
      }
      switch (e.key) {
        case 'p': setMode('pen'); break;
        case 'r': setMode('rect'); break;
        case 'a': setMode('arrow'); break;
        case 'h': setMode('highlight'); break;
        case 'Escape': setMode('read'); break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const commitHighlight = useCallback(() => {
    const range = pendingRangeRef.current;
    const iframeWin = iframeWinRef.current as (Window & AnnotatorIframeWindow) | null;
    if (!range || !iframeWin) return;

    const exact = range.toString();
    if (!exact.trim()) return;

    // Prefix/suffix: 32 chars from the boundary text nodes for TextQuoteSelector
    const startNode = range.startContainer;
    const endNode = range.endContainer;
    const prefix =
      startNode.nodeType === Node.TEXT_NODE
        ? (startNode.textContent ?? '').slice(Math.max(0, range.startOffset - 32), range.startOffset)
        : '';
    const suffix =
      endNode.nodeType === Node.TEXT_NODE
        ? (endNode.textContent ?? '').slice(range.endOffset, range.endOffset + 32)
        : '';

    // Nearest block-level ancestor for re-anchoring on restore
    let blockEl: Element | null =
      range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? (range.commonAncestorContainer as Element)
        : range.commonAncestorContainer.parentElement;
    while (blockEl && !BLOCK_TAGS.has(blockEl.tagName)) blockEl = blockEl.parentElement;
    const sel = blockEl ? blockSelector(blockEl) : 'body';

    // Apply via CSS Highlight API — accumulate ranges per color
    const key = `hl-${activeColor}`;
    let hl = liveHighlightsRef.current.get(key);
    if (!hl) {
      hl = new iframeWin.Highlight(range);
      iframeWin.CSS.highlights.set(key, hl);
      liveHighlightsRef.current.set(key, hl);
    } else {
      hl.add(range);
    }

    // Clear the browser's selection UI
    iframeWin.getSelection()?.removeAllRanges();
    pendingRangeRef.current = null;
    setHasPendingSelection(false);

    const newId = generateId();
    const capturedRange = range;
    const capturedKey = key;
    undoStack.current.push(() => {
      const hlObj = liveHighlightsRef.current.get(capturedKey);
      if (hlObj) hlObj.delete(capturedRange);
      setHighlights(prev => prev.filter(h => h.id !== newId));
    });

    setHighlights((prev) => [
      ...prev,
      {
        type: 'highlight',
        id: newId,
        color: activeColor,
        text: exact,
        selector: { exact, prefix, suffix, blockSelector: sel },
      },
    ]);
  }, [activeColor]);

  // Phase 3.10: serialize annotations and POST to backend
  const handleSave = useCallback(async () => {
    if (!sessionId) return;
    setSaveStatus('saving');
    try {
      const annotations: Annotation[] = [...highlights];
      if (konvaStageRef.current && konvaLayerRef.current &&
          konvaLayerRef.current.getChildren().length > 0) {
        const drawing: DrawingAnnotation = {
          type: 'drawing',
          canvas: konvaStageRef.current.toJSON(),
        };
        annotations.push(drawing);
      }
      await apiClient.saveAnnotations(sessionId, annotations);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    }
  }, [sessionId, highlights]);

  useEffect(() => {
    if (!sessionId) {
      navigate('/');
      return;
    }

    const loadSession = async () => {
      try {
        const data = await apiClient.getSession(sessionId);
        sessionRef.current = data;
        setSession(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load session');
      } finally {
        setLoading(false);
      }
    };

    loadSession();
  }, [sessionId, navigate]);

  // Phase 3.1: generate blob URL when snapshot arrives; strip CSP first, revoke on cleanup
  useEffect(() => {
    if (!session?.html_snapshot) return;
    const clean = stripCsp(session.html_snapshot);
    const blob = new Blob([clean], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    setIframeReady(false);
    setBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [session?.html_snapshot]);

  // Disconnect ResizeObserver on unmount
  useEffect(() => {
    return () => {
      resizeObserverRef.current?.disconnect();
    };
  }, []);

  // Phase 3.2 + 3.3 + 3.4: iframe handshake — runs after each iframe load
  const handleIframeLoad = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument || !iframe?.contentWindow) return;

    const iframeDoc = iframe.contentDocument;
    const iframeWin = iframe.contentWindow;

    iframeDocRef.current = iframeDoc;
    iframeWinRef.current = iframeWin;

    // Phase 3.2: grow iframe to its full document height so outer page scrolls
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

    // Phase 3.3: inject ::highlight() CSS rules into the iframe's <head>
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

    // Phase 3.4: listen for text selections inside the iframe
    const handleSelectionChange = () => {
      const sel = iframeWin.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        pendingRangeRef.current = sel.getRangeAt(0).cloneRange();
        setHasPendingSelection(true);
      } else {
        pendingRangeRef.current = null;
        setHasPendingSelection(false);
      }
    };

    iframeDoc.addEventListener('selectionchange', handleSelectionChange);
    // Store cleanup fn on the iframe element for next reload
    (iframe as HTMLIFrameElement & { _removeSelectionListener?: () => void })
      ._removeSelectionListener?.();
    (iframe as HTMLIFrameElement & { _removeSelectionListener?: () => void })
      ._removeSelectionListener = () =>
        iframeDoc.removeEventListener('selectionchange', handleSelectionChange);

    // Phase 3.6: initialise Konva directly from parent using iframe's DOM element
    // Konva v10 uses container.ownerDocument internally so elements are created
    // in the correct iframe context despite being called from the parent frame.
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

    // Phase 3.13: sync tab title from iframe document
    const iframeTitle = iframeDoc.title;
    if (iframeTitle) document.title = `${iframeTitle} — Annotator`;

    // Phase 3.11: restore saved annotations from backend
    const saved = sessionRef.current?.annotations ?? [];
    const savedHighlights = saved.filter((a): a is HighlightAnnotation => a.type === 'highlight');
    const savedDrawing = saved.find((a): a is DrawingAnnotation => a.type === 'drawing');

    // Clear any stale live-highlight objects then re-apply each saved highlight
    liveHighlightsRef.current.clear();
    if (savedHighlights.length > 0) {
      const iframeWinTyped = iframeWin as unknown as Window & AnnotatorIframeWindow;
      for (const ann of savedHighlights) {
        const range = restoreHighlightRange(iframeDoc, ann);
        if (!range) continue;
        const key = `hl-${ann.color}`;
        let hl = liveHighlightsRef.current.get(key);
        if (!hl) {
          hl = new iframeWinTyped.Highlight(range);
          iframeWinTyped.CSS.highlights.set(key, hl);
          liveHighlightsRef.current.set(key, hl);
        } else {
          hl.add(range);
        }
      }
      setHighlights(savedHighlights);
    }

    // Restore Konva drawing — extract layer children from saved stage JSON
    if (savedDrawing) {
      try {
        const parsed = JSON.parse(savedDrawing.canvas) as {
          className?: string; children?: unknown[]
        };
        // Handle both stage JSON ({ className:'Stage', children:[{ className:'Layer', children:[...] }] })
        // and bare layer JSON ({ className:'Layer', children:[...] })
        const layerData = parsed.className === 'Stage' ? parsed.children?.[0] : parsed;
        if (layerData) {
          const tempLayer = Konva.Node.create(layerData) as Konva.Layer;
          const children = tempLayer.getChildren().slice();
          children.forEach(child => layer.add(child as Konva.Shape));
          layer.batchDraw();
          tempLayer.destroy();
          setDrawingShapeCount(children.length);
        }
      } catch (e) {
        console.warn('Failed to restore drawing:', e);
      }
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
          <p className="mt-4 text-gray-600">Loading snapshot...</p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="text-red-500 mb-4">
            <svg
              className="mx-auto h-12 w-12"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Error Loading Session
          </h2>
          <p className="text-gray-600 mb-6">{error || 'Session not found'}</p>
          <button
            onClick={() => navigate('/')}
            className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      {/* Toolbar */}
      <div className="sticky top-0 z-50 bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-2">

          {/* Row 1: session metadata + navigation */}
          <div className="flex items-center justify-between gap-2 mb-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <button onClick={() => { document.title = 'Annotator'; navigate('/'); }}
                className="flex-shrink-0 px-2 py-1 rounded text-sm text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 transition"
                title="Back to Home">
                ← Home
              </button>
              <span className="text-gray-300 text-sm">|</span>
              <a
                href={session.original_url}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate text-xs text-indigo-500 hover:underline min-w-0"
                title={session.original_url}>
                {session.original_url.replace(/^https?:\/\//, '').slice(0, 60)}{session.original_url.length > 66 ? '…' : ''}
              </a>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0 text-xs text-gray-400">
              {/* Annotation count badge */}
              {(highlights.length > 0 || drawingShapeCount > 0) && (
                <span className="bg-gray-100 rounded px-2 py-0.5">
                  {highlights.length > 0 && `${highlights.length} highlight${highlights.length !== 1 ? 's' : ''}`}
                  {highlights.length > 0 && drawingShapeCount > 0 && ', '}
                  {drawingShapeCount > 0 && `${drawingShapeCount} drawing${drawingShapeCount !== 1 ? 's' : ''}`}
                </span>
              )}
              <span title={new Date(session.created_at).toLocaleString()}>
                Captured {new Date(session.created_at).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Row 2: tools */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-1 flex-wrap">

              {/* Read mode */}
              <button onClick={() => setMode('read')} title="Read mode (Esc)"
                className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'read' ? 'bg-indigo-100 ring-2 ring-indigo-400 text-indigo-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                ☝️ Read
              </button>

              {/* Pen */}
              <button onClick={() => setMode('pen')} disabled={!konvaReady} title="Freehand pen (p)"
                className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'pen' ? 'bg-indigo-100 ring-2 ring-indigo-400 text-indigo-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40'}`}>
                ✏️ Pen
              </button>

              {/* Rect */}
              <button onClick={() => setMode('rect')} disabled={!konvaReady} title="Rectangle box (r)"
                className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'rect' ? 'bg-indigo-100 ring-2 ring-indigo-400 text-indigo-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40'}`}>
                ▭ Box
              </button>

              {/* Arrow */}
              <button onClick={() => setMode('arrow')} disabled={!konvaReady} title="Arrow (a)"
                className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'arrow' ? 'bg-indigo-100 ring-2 ring-indigo-400 text-indigo-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40'}`}>
                → Arrow
              </button>

              {/* Stroke color swatches (shown for draw modes) */}
              {(mode === 'pen' || mode === 'rect' || mode === 'arrow') && (
                <div className="flex items-center gap-1 pl-2 border-l border-gray-200">
                  {['#e53e3e','#3182ce','#38a169','#d69e2e','#000000'].map((c) => (
                    <button key={c} title={c} onClick={() => setStrokeColor(c)}
                      className={`w-6 h-6 rounded-full border-2 transition ${strokeColor === c ? 'border-gray-800 scale-110' : 'border-transparent hover:border-gray-400'}`}
                      style={{ backgroundColor: c }} />
                  ))}
                </div>
              )}

              <div className="w-px h-6 bg-gray-200 mx-1" />

              {/* Highlight button */}
              <button onClick={() => { setMode('highlight'); if (hasPendingSelection) commitHighlight(); }}
                disabled={mode !== 'highlight' && !hasPendingSelection}
                title="Highlight selected text (h)"
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm transition font-medium
                  ${hasPendingSelection
                    ? 'text-yellow-900 ring-2 ring-offset-1 ring-gray-400 cursor-pointer hover:opacity-90'
                    : mode === 'highlight'
                      ? 'bg-yellow-100 ring-2 ring-yellow-400 text-yellow-800'
                      : 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-60'}`}
                style={hasPendingSelection ? { backgroundColor: HIGHLIGHT_COLORS[activeColor] } : {}}>
                🖊 Highlight
              </button>

              {/* Highlight color swatches */}
              <div className="flex items-center gap-1">
                {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((color) => (
                  <button key={color} title={color} onClick={() => setActiveColor(color)}
                    className={`w-5 h-5 rounded-full border-2 transition ${activeColor === color ? 'border-gray-800 scale-110' : 'border-transparent hover:border-gray-400'}`}
                    style={{ backgroundColor: HIGHLIGHT_COLORS[color] }} />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => undoStack.current.pop()?.()} title="Undo (Ctrl+Z)"
                className="px-3 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
                ↩ Undo
              </button>
              <button
                disabled={saveStatus === 'saving'}
                className={`px-4 py-2 rounded-lg transition text-sm ${
                  saveStatus === 'saving' ? 'bg-indigo-400 text-white cursor-wait' :
                  saveStatus === 'saved'  ? 'bg-green-600 text-white' :
                  saveStatus === 'error'  ? 'bg-red-600 text-white' :
                  'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
                onClick={handleSave}>
                {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? '✓ Saved' : saveStatus === 'error' ? 'Error!' : 'Save'}
              </button>
              {/* Help popover toggle */}
              <button onClick={() => setShowHelp(v => !v)}
                className={`w-7 h-7 rounded-full text-sm font-bold transition border ${
                  showHelp ? 'bg-indigo-100 border-indigo-400 text-indigo-700' : 'border-gray-300 text-gray-400 hover:border-gray-400 hover:text-gray-600'
                }`}
                title="Keyboard shortcuts">
                ?
              </button>
            </div>
          </div>

          {/* Help panel */}
          {showHelp && (
            <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200 text-xs text-gray-600 grid grid-cols-2 gap-x-8 gap-y-1">
              <span><kbd className="bg-white border border-gray-300 rounded px-1">Esc</kbd> Read / scroll mode</span>
              <span><kbd className="bg-white border border-gray-300 rounded px-1">h</kbd> Highlight mode</span>
              <span><kbd className="bg-white border border-gray-300 rounded px-1">p</kbd> Freehand pen</span>
              <span><kbd className="bg-white border border-gray-300 rounded px-1">r</kbd> Rectangle box</span>
              <span><kbd className="bg-white border border-gray-300 rounded px-1">a</kbd> Arrow</span>
              <span><kbd className="bg-white border border-gray-300 rounded px-1">Ctrl Z</kbd> Undo last action</span>
              <span className="col-span-2 text-gray-400 pt-1">Select text then click Highlight (or press h) to apply. Draw by clicking and dragging on the page.</span>
            </div>
          )}
        </div>
      </div>

      {/* Snapshot Display */}
      <div className="flex-1 overflow-auto bg-gray-100">
        <div className="max-w-7xl mx-auto p-4">
          <div className="bg-white rounded-lg shadow-lg overflow-hidden relative">
            {/* Loading skeleton — absolute overlay, disappears once iframe fires onLoad */}
            {!iframeReady && blobUrl && (
              <div className="absolute inset-0 z-10 bg-white animate-pulse p-6 space-y-4">
                <div className="h-8 bg-gray-200 rounded w-2/3" />
                <div className="h-4 bg-gray-200 rounded w-1/3" />
                <div className="space-y-2 pt-4">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className={`h-4 bg-gray-200 rounded ${i % 3 === 2 ? 'w-3/4' : 'w-full'}`} />
                  ))}
                </div>
                <div className="h-32 bg-gray-200 rounded" />
                <div className="space-y-2">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className={`h-4 bg-gray-200 rounded ${i % 3 === 2 ? 'w-1/2' : 'w-full'}`} />
                  ))}
                </div>
              </div>
            )}
            {blobUrl ? (
              <iframe
                ref={iframeRef}
                src={blobUrl}
                onLoad={handleIframeLoad}
                title="Page Snapshot"
                style={{ width: '100%', border: 'none', display: 'block', minHeight: '200px' }}
              />
            ) : (
              <div className="flex items-center justify-center h-48">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Session info panel will be implemented in the future */}
    </div>
  );
}
