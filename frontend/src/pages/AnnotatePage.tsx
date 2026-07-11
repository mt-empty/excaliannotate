import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Konva from 'konva';
import { apiClient } from '../services/api';
import type { GetSessionResponse, Annotation, DrawingAnnotation } from '../services/schemas';
import { annotationsEqual, draftStorageKey, parseDraft, serializeDraft } from '../lib/draft-utils';
import { useIframeAnnotator } from '../hooks/useIframeAnnotator';
import { useHighlightTools } from '../hooks/useHighlightTools';
import { useDrawingTools } from '../hooks/useDrawingTools';
import { AnnotateToolbar } from '../components/annotate/AnnotateToolbar';
import { AnnotateSkeleton } from '../components/annotate/AnnotateSkeleton';

type HistoryCommand = {
  undo: () => void;
  redo: () => void;
};

type RecoveryPromptState = {
  server: GetSessionResponse;
  localAnnotations: Annotation[];
};

export default function AnnotatePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [session, setSession] = useState<GetSessionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [localDraftStatus, setLocalDraftStatus] = useState<'none' | 'dirty' | 'recovered'>('none');
  const [recoveryPrompt, setRecoveryPrompt] = useState<RecoveryPromptState | null>(null);
  const [participantCount, setParticipantCount] = useState(0);
  const [collabStatus, setCollabStatus] = useState<'connecting' | 'connected' | 'resynced' | 'error'>('connecting');
  const [viewLabel, setViewLabel] = useState('Top');
  const [isSpacePanActive, setIsSpacePanActive] = useState(false);
  const [isPanningViewport, setIsPanningViewport] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const undoStack = useRef<HistoryCommand[]>([]);
  const redoStack = useRef<HistoryCommand[]>([]);
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });

  const syncHistoryState = useCallback(() => {
    setHistoryState({
      canUndo: undoStack.current.length > 0,
      canRedo: redoStack.current.length > 0,
    });
  }, []);

  const pushCommand = useCallback((cmd: HistoryCommand) => {
    undoStack.current.push(cmd);
    redoStack.current = [];
    syncHistoryState();
  }, [syncHistoryState]);

  const handleUndo = useCallback(() => {
    const cmd = undoStack.current.pop();
    if (!cmd) return;
    cmd.undo();
    redoStack.current.push(cmd);
    syncHistoryState();
  }, [syncHistoryState]);

  const handleRedo = useCallback(() => {
    const cmd = redoStack.current.pop();
    if (!cmd) return;
    cmd.redo();
    undoStack.current.push(cmd);
    syncHistoryState();
  }, [syncHistoryState]);

  // Shared iframe refs owned by the orchestrator — written by useIframeAnnotator,
  // read by useHighlightTools (both need them, passing avoids circular hook deps)
  const iframeDocRef = useRef<Document | null>(null);
  const iframeWinRef = useRef<Window | null>(null);

  // Ref to break the hook-ordering cycle: drawing is defined after iframe
  const setDrawingShapeCountRef = useRef<((n: number) => void) | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const panStartRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const lastCursorRef = useRef<{ x: number; y: number } | null>(null);
  const lastPresenceSentAtRef = useRef(0);
  const lastRealtimeSnapshotRef = useRef<Annotation[]>([]);
  const serverVersionRef = useRef(0);

  // ── Hooks ──────────────────────────────────────────────────────────────────

  const highlight = useHighlightTools({ iframeDocRef, iframeWinRef, pushCommand });

  const iframe = useIframeAnnotator({
    session,
    iframeDocRef,
    iframeWinRef,
    onRestored: (savedHighlights, shapeCount) => {
      highlight.restoreHighlights(savedHighlights);
      setDrawingShapeCountRef.current?.(shapeCount);
    },
    onSelectionChange: highlight.handleSelectionChange,
  });

  const drawing = useDrawingTools({
    konvaStageRef: iframe.konvaStageRef,
    konvaLayerRef: iframe.konvaLayerRef,
    iframeDocRef,
    konvaReady: iframe.konvaReady,
    pushCommand,
  });

  const {
    blobUrl,
    iframeRef,
    konvaStageRef,
    konvaLayerRef,
    iframeReady,
    konvaReady,
    handleIframeLoad,
  } = iframe;

  const {
    mode,
    setMode,
    drawState,
    strokeColor,
    setStrokeColor,
    drawingShapeCount,
    setDrawingShapeCount,
    cancelDraw,
    deleteSelected,
    hasSelection,
    duplicateSelected,
    bringToFront,
    sendToBack,
    nudgeSelected,
  } = drawing;

  useEffect(() => {
    setDrawingShapeCountRef.current = setDrawingShapeCount;
  }, [setDrawingShapeCount]);

  useEffect(() => {
    if (!session) return;
    lastRealtimeSnapshotRef.current = session.annotations;
  }, [session]);

  const restoreHighlightsRef = useRef(highlight.restoreHighlights);
  useEffect(() => { restoreHighlightsRef.current = highlight.restoreHighlights; }, [highlight.restoreHighlights]);

  const applyAuthoritativeAnnotations = useCallback((annotations: Annotation[]) => {
    const highlights = annotations.filter((a): a is Extract<Annotation, { type: 'highlight' }> => a.type === 'highlight');
    const drawing = annotations.find((a): a is DrawingAnnotation => a.type === 'drawing');

    restoreHighlightsRef.current(highlights);

    const layer = konvaLayerRef.current;
    if (!layer) return;

    const children = layer.getChildren().slice();
    children
      .filter((child) => !(child instanceof Konva.Transformer))
      .forEach((child) => child.destroy());

    if (drawing) {
      try {
        const parsed = JSON.parse(drawing.canvas) as {
          className?: string;
          children?: unknown[];
        };
        const layerData = parsed.className === 'Stage' ? parsed.children?.[0] : parsed;
        if (layerData) {
          const tempLayer = Konva.Node.create(layerData) as Konva.Layer;
          const restored = tempLayer.getChildren().slice();
          restored.forEach((child) => layer.add(child as Konva.Shape));
          tempLayer.destroy();
        }
      } catch {
        // Keep the layer cleared if authoritative drawing payload is invalid.
      }
    }

    layer.batchDraw();
    setDrawingShapeCount(
      layer.getChildren().filter((n) => !(n instanceof Konva.Transformer)).length,
    );
  }, [konvaLayerRef, setDrawingShapeCount]);

  // ── Session load ───────────────────────────────────────────────────────────

  useEffect(() => {
    if (!sessionId) { navigate('/'); return; }

    const controller = new AbortController();

    apiClient.getSession(sessionId, controller.signal)
      .then((data) => {
        const key = draftStorageKey(sessionId);
        const draft = parseDraft(localStorage.getItem(key));

        if (draft && !annotationsEqual(draft.annotations, data.annotations)) {
          setRecoveryPrompt({
            server: data,
            localAnnotations: draft.annotations,
          });
          return;
        }

        setSession(data);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load session');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [sessionId, navigate]);

  // ── Realtime room transport ───────────────────────────────────────────────

  useEffect(() => {
    if (!sessionId || !session) return;

    const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
    const wsBase = apiBase.startsWith('https://')
      ? apiBase.replace('https://', 'wss://')
      : apiBase.replace('http://', 'ws://');

    let disposed = false;
    let reconnectAttempt = 0;

    const sendPresence = (ws: WebSocket) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const now = Date.now();
      if (now - lastPresenceSentAtRef.current < 80) return;
      lastPresenceSentAtRef.current = now;

      const payload = {
        type: 'presence',
        cursor: lastCursorRef.current,
        viewport: {
          x: window.scrollX,
          y: window.scrollY,
          width: window.innerWidth,
          height: window.innerHeight,
        },
      };
      ws.send(JSON.stringify(payload));
    };

    const onMouseMove = (e: MouseEvent) => {
      lastCursorRef.current = { x: e.clientX, y: e.clientY };
      const ws = socketRef.current;
      if (ws) sendPresence(ws);
    };
    const onViewportChange = () => {
      const ws = socketRef.current;
      if (ws) sendPresence(ws);
    };

    const connect = () => {
      if (disposed) return;
      const ws = new WebSocket(`${wsBase}/api/rooms/${sessionId}/ws`);
      socketRef.current = ws;

      ws.addEventListener('open', () => {
        reconnectAttempt = 0;
        setCollabStatus('connected');
        ws.send(JSON.stringify({ type: 'resync-request' }));
        sendPresence(ws);
      });

      ws.addEventListener('message', (event: MessageEvent<string>) => {
        try {
          const payload = JSON.parse(event.data) as {
            type?: string;
            participants?: unknown[];
            event?: string;
            annotations?: Annotation[];
            authoritative?: { annotations?: Annotation[] };
            version?: number;
            serverVersion?: number;
          };

          if (payload.type === 'presence' && Array.isArray(payload.participants)) {
            setParticipantCount(payload.participants.length);
            return;
          }

          if (payload.type === 'edit' && typeof payload.version === 'number') {
            serverVersionRef.current = payload.version;
            return;
          }

          if (payload.type === 'resync' && Array.isArray(payload.annotations)) {
            if (typeof payload.version === 'number') {
              serverVersionRef.current = payload.version;
            }
            applyAuthoritativeAnnotations(payload.annotations);
            setCollabStatus('resynced');
            window.setTimeout(() => setCollabStatus('connected'), 1200);
            return;
          }

          if (payload.type === 'system' && payload.event === 'conflict') {
            if (typeof payload.serverVersion === 'number') {
              serverVersionRef.current = payload.serverVersion;
            }
            const authoritative = payload.authoritative?.annotations;
            if (Array.isArray(authoritative)) {
              applyAuthoritativeAnnotations(authoritative);
            }
            setCollabStatus('resynced');
            return;
          }

          if (payload.type === 'system' && payload.event === 'warning') {
            setCollabStatus('error');
          }
        } catch {
          // Ignore malformed transport payloads; this is best-effort UI state.
        }
      });

      ws.addEventListener('error', () => setCollabStatus('error'));
      ws.addEventListener('close', () => {
        if (disposed) return;
        setCollabStatus('connecting');
        setParticipantCount(0);
        reconnectAttempt += 1;
        const backoff = Math.min(3000, 300 * reconnectAttempt);
        reconnectTimerRef.current = window.setTimeout(connect, backoff);
      });
    };

    connect();

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('scroll', onViewportChange, { passive: true });
    window.addEventListener('resize', onViewportChange);

    return () => {
      disposed = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('scroll', onViewportChange);
      window.removeEventListener('resize', onViewportChange);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [applyAuthoritativeAnnotations, sessionId, session]);

  const scrollViewportTo = useCallback((target: 'top' | 'middle' | 'bottom' | 'reset') => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const maxTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    if (target === 'top' || target === 'reset') {
      viewport.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      setViewLabel('Top');
      return;
    }
    if (target === 'middle') {
      viewport.scrollTo({ top: Math.round(maxTop / 2), behavior: 'smooth' });
      setViewLabel('Middle');
      return;
    }
    viewport.scrollTo({ top: maxTop, behavior: 'smooth' });
    setViewLabel('Bottom');
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onScroll = () => {
      const maxTop = Math.max(1, viewport.scrollHeight - viewport.clientHeight);
      const ratio = viewport.scrollTop / maxTop;
      if (ratio <= 0.05) setViewLabel('Top');
      else if (ratio >= 0.95) setViewLabel('Bottom');
      else setViewLabel('Middle');
    };
    viewport.addEventListener('scroll', onScroll, { passive: true });
    return () => viewport.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        e.preventDefault();
        setIsSpacePanActive(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePanActive(false);
        setIsPanningViewport(false);
        panStartRef.current = null;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      switch (e.key) {
        case '1': scrollViewportTo('top'); break;
        case '2': scrollViewportTo('middle'); break;
        case '3': scrollViewportTo('bottom'); break;
        case '0': scrollViewportTo('reset'); break;
        case 's': setMode('select'); break;
        case 'p': setMode('pen'); break;
        case 'r': setMode('rect'); break;
        case 'a': setMode('arrow'); break;
        case 'h': setMode('highlight'); break;
        case 'd': setMode('erase'); break;
        case 'Delete':
        case 'Backspace':
          if (deleteSelected()) e.preventDefault();
          break;
        case 'ArrowUp':
          if (nudgeSelected(0, e.shiftKey ? -10 : -1)) e.preventDefault();
          break;
        case 'ArrowDown':
          if (nudgeSelected(0, e.shiftKey ? 10 : 1)) e.preventDefault();
          break;
        case 'ArrowLeft':
          if (nudgeSelected(e.shiftKey ? -10 : -1, 0)) e.preventDefault();
          break;
        case 'ArrowRight':
          if (nudgeSelected(e.shiftKey ? 10 : 1, 0)) e.preventDefault();
          break;
        case 'Escape':
          if (!cancelDraw()) setMode('read');
          break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setMode, cancelDraw, deleteSelected, drawState, handleUndo, handleRedo, scrollViewportTo, duplicateSelected, nudgeSelected]);

  const buildAnnotationsSnapshot = useCallback((): Annotation[] => {
    const annotations: Annotation[] = [...highlight.highlights];
    if (konvaStageRef.current && konvaLayerRef.current) {
      const shapeCount = konvaLayerRef.current
        .getChildren()
        .filter((n) => !n.className.includes('Transformer')).length;
      if (shapeCount > 0) {
        const drawingAnn: DrawingAnnotation = {
          type: 'drawing',
          canvas: konvaStageRef.current.toJSON(),
        };
        annotations.push(drawingAnn);
      }
    }
    return annotations;
  }, [highlight.highlights, konvaLayerRef, konvaStageRef]);

  const handleRecoveryChoice = useCallback((choice: 'keep-local' | 'keep-server' | 'discard') => {
    if (!sessionId || !recoveryPrompt) return;
    const key = draftStorageKey(sessionId);

    if (choice === 'keep-local') {
      setSession({ ...recoveryPrompt.server, annotations: recoveryPrompt.localAnnotations });
      setLocalDraftStatus('recovered');
    } else if (choice === 'keep-server') {
      setSession(recoveryPrompt.server);
      localStorage.removeItem(key);
      setLocalDraftStatus('none');
    } else {
      setSession({ ...recoveryPrompt.server, annotations: [] });
      localStorage.removeItem(key);
      setLocalDraftStatus('none');
    }

    setRecoveryPrompt(null);
  }, [recoveryPrompt, sessionId]);

  useEffect(() => {
    if (!sessionId || !session) return;
    if (!iframeReady || !konvaReady) return;

    const snapshot = buildAnnotationsSnapshot();
    if (annotationsEqual(snapshot, session.annotations)) return;

    const key = draftStorageKey(sessionId);
    localStorage.setItem(key, serializeDraft(sessionId, snapshot));
    if (localDraftStatus !== 'dirty') {
      const raf = window.requestAnimationFrame(() => setLocalDraftStatus('dirty'));
      return () => window.cancelAnimationFrame(raf);
    }
  }, [
    buildAnnotationsSnapshot,
    drawingShapeCount,
    iframeReady,
    konvaReady,
    localDraftStatus,
    session,
    sessionId,
  ]);

  useEffect(() => {
    if (!sessionId || !session) return;
    if (!iframeReady || !konvaReady) return;

    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    const snapshot = buildAnnotationsSnapshot();
    const prev = lastRealtimeSnapshotRef.current;

    const idOf = (annotation: Annotation) =>
      annotation.type === 'highlight' ? annotation.id : 'drawing';

    const prevById = new Map(prev.map((ann) => [idOf(ann), ann]));
    const nextById = new Map(snapshot.map((ann) => [idOf(ann), ann]));

    for (const [id, ann] of nextById) {
      const existing = prevById.get(id);
      const op = !existing ? 'create' : annotationsEqual([existing], [ann]) ? null : 'update';
      if (!op) continue;

      socket.send(JSON.stringify({
        type: 'edit',
        op,
        annotationId: id,
        annotation: ann,
        opId: crypto.randomUUID(),
        baseVersion: serverVersionRef.current,
      }));
    }

    for (const [id] of prevById) {
      if (nextById.has(id)) continue;
      socket.send(JSON.stringify({
        type: 'edit',
        op: 'delete',
        annotationId: id,
        opId: crypto.randomUUID(),
        baseVersion: serverVersionRef.current,
      }));
    }

    lastRealtimeSnapshotRef.current = snapshot;
  }, [
    buildAnnotationsSnapshot,
    drawingShapeCount,
    iframeReady,
    konvaReady,
    session,
    sessionId,
  ]);

  // ── Save ───────────────────────────────────────────────────────────────────

  const handleSave = useCallback(async () => {
    if (!sessionId || !session) return;
    setSaveStatus('saving');
    try {
      const annotations = buildAnnotationsSnapshot();
      await apiClient.saveAnnotations(sessionId, annotations);
      localStorage.removeItem(draftStorageKey(sessionId));
      setSession({ ...session, annotations });
      setLocalDraftStatus('none');
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    }
  }, [buildAnnotationsSnapshot, session, sessionId]);

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600" />
          <p className="mt-4 text-gray-600">Loading snapshot...</p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    if (recoveryPrompt) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Recover Local Draft?</h2>
            <p className="text-gray-600 mb-6">
              We found a local draft that differs from the server copy for this session.
            </p>
            <div className="grid gap-2">
              <button
                onClick={() => handleRecoveryChoice('keep-local')}
                className="w-full bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition">
                Keep Local Draft
              </button>
              <button
                onClick={() => handleRecoveryChoice('keep-server')}
                className="w-full bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition">
                Keep Server Version
              </button>
              <button
                onClick={() => handleRecoveryChoice('discard')}
                className="w-full bg-red-100 text-red-700 px-4 py-2 rounded-lg hover:bg-red-200 transition">
                Discard Both and Start Blank
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="text-red-500 mb-4">
            <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Session</h2>
          <p className="text-gray-600 mb-6">{error || 'Session not found'}</p>
          <button onClick={() => navigate('/')}
            className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition">
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <AnnotateToolbar
        mode={mode}
        setMode={setMode}
        konvaReady={konvaReady}
        strokeColor={strokeColor}
        setStrokeColor={setStrokeColor}
        drawingShapeCount={drawingShapeCount}
        activeColor={highlight.activeColor}
        setActiveColor={highlight.setActiveColor}
        hasPendingSelection={highlight.hasPendingSelection}
        commitHighlight={highlight.commitHighlight}
        highlightCount={highlight.highlights.length}
        saveStatus={saveStatus}
        localDraftStatus={localDraftStatus}
        onSave={handleSave}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyState.canUndo}
        canRedo={historyState.canRedo}
        hasSelection={hasSelection}
        onDuplicate={duplicateSelected}
        onBringToFront={bringToFront}
        onSendToBack={sendToBack}
        onDeleteSelection={deleteSelected}
        viewLabel={viewLabel}
        onViewTop={() => scrollViewportTo('top')}
        onViewMiddle={() => scrollViewportTo('middle')}
        onViewBottom={() => scrollViewportTo('bottom')}
        onViewReset={() => scrollViewportTo('reset')}
        showHelp={showHelp}
        setShowHelp={setShowHelp}
        session={session}
        participantCount={participantCount}
        collabStatus={collabStatus}
        onNavigateHome={() => { document.title = 'Excaliannote'; navigate('/'); }}
      />
      <div ref={viewportRef} className="flex-1 overflow-auto bg-gray-100">
        <div className="max-w-7xl mx-auto p-4">
          <div className="bg-white rounded-lg shadow-lg overflow-hidden relative">
            {!iframeReady && blobUrl && <AnnotateSkeleton />}
            {(isSpacePanActive || isPanningViewport) && (
              <div
                className={`absolute inset-0 z-20 ${isPanningViewport ? 'cursor-grabbing' : 'cursor-grab'}`}
                onMouseDown={(e) => {
                  if (!isSpacePanActive) return;
                  const viewport = viewportRef.current;
                  if (!viewport) return;
                  e.preventDefault();
                  setIsPanningViewport(true);
                  panStartRef.current = {
                    x: e.clientX,
                    y: e.clientY,
                    left: viewport.scrollLeft,
                    top: viewport.scrollTop,
                  };
                }}
                onMouseMove={(e) => {
                  if (!isPanningViewport || !panStartRef.current) return;
                  const viewport = viewportRef.current;
                  if (!viewport) return;
                  const dx = e.clientX - panStartRef.current.x;
                  const dy = e.clientY - panStartRef.current.y;
                  viewport.scrollLeft = panStartRef.current.left - dx;
                  viewport.scrollTop = panStartRef.current.top - dy;
                }}
                onMouseUp={() => {
                  setIsPanningViewport(false);
                  panStartRef.current = null;
                }}
                onMouseLeave={() => {
                  setIsPanningViewport(false);
                  panStartRef.current = null;
                }}
              />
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
    </div>
  );
}
