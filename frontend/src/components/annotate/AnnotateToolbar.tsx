import type { GetSessionResponse } from '../../services/schemas';
import { HIGHLIGHT_COLORS, type HighlightColor, type ToolMode } from '../../lib/annotate-utils';

interface AnnotateToolbarProps {
  // Drawing
  mode: ToolMode;
  setMode: (m: ToolMode) => void;
  konvaReady: boolean;
  strokeColor: string;
  setStrokeColor: (c: string) => void;
  drawingShapeCount: number;
  // Highlights
  activeColor: HighlightColor;
  setActiveColor: (c: HighlightColor) => void;
  hasPendingSelection: boolean;
  commitHighlight: () => void;
  highlightCount: number;
  // Save
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  localDraftStatus: 'none' | 'dirty' | 'recovered';
  onSave: () => void;
  // Undo
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  // Selection actions
  hasSelection: boolean;
  onDuplicate: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onDeleteSelection: () => void;
  // Viewport
  viewLabel: string;
  onViewTop: () => void;
  onViewMiddle: () => void;
  onViewBottom: () => void;
  onViewReset: () => void;
  // Help
  showHelp: boolean;
  setShowHelp: React.Dispatch<React.SetStateAction<boolean>>;
  // Session metadata
  session: GetSessionResponse;
  // Navigation
  onNavigateHome: () => void;
  // Collaboration
  participantCount: number;
  collabStatus: 'connecting' | 'connected' | 'resynced' | 'error';
}

export function AnnotateToolbar({
  mode, setMode, konvaReady, strokeColor, setStrokeColor, drawingShapeCount,
  activeColor, setActiveColor, hasPendingSelection, commitHighlight, highlightCount,
  saveStatus, localDraftStatus, onSave, onUndo, onRedo, canUndo, canRedo,
  hasSelection, onDuplicate, onBringToFront, onSendToBack, onDeleteSelection,
  viewLabel, onViewTop, onViewMiddle, onViewBottom, onViewReset,
  showHelp, setShowHelp,
  session, onNavigateHome,
  participantCount, collabStatus,
}: AnnotateToolbarProps) {
  const isDrawMode = mode === 'pen' || mode === 'rect' || mode === 'arrow';

  return (
    <div className="sticky top-0 z-50 bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 py-2">

        {/* Row 1: session metadata + navigation */}
        <div className="flex items-center justify-between gap-2 mb-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onNavigateHome}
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
              {session.original_url.replace(/^https?:\/\//, '').slice(0, 60)}
              {session.original_url.length > 66 ? '…' : ''}
            </a>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0 text-xs text-gray-400">
            {(highlightCount > 0 || drawingShapeCount > 0) && (
              <span className="bg-gray-100 rounded px-2 py-0.5">
                {highlightCount > 0 && `${highlightCount} highlight${highlightCount !== 1 ? 's' : ''}`}
                {highlightCount > 0 && drawingShapeCount > 0 && ', '}
                {drawingShapeCount > 0 && `${drawingShapeCount} drawing${drawingShapeCount !== 1 ? 's' : ''}`}
              </span>
            )}
            <span title={new Date(session.created_at).toLocaleString()}>
              Captured {new Date(session.created_at).toLocaleDateString()}
            </span>
            <span className="bg-indigo-50 text-indigo-700 rounded px-2 py-0.5" title="Room presence">
              {`👥 ${participantCount} online`}
            </span>
            <span
              className={`rounded px-2 py-0.5 ${
                collabStatus === 'connected'
                  ? 'bg-green-100 text-green-700'
                  : collabStatus === 'resynced'
                    ? 'bg-blue-100 text-blue-700'
                  : collabStatus === 'connecting'
                    ? 'bg-gray-100 text-gray-600'
                    : 'bg-red-100 text-red-700'
              }`}
              title="Realtime transport status">
              {collabStatus === 'connected'
                ? 'Realtime: connected'
                : collabStatus === 'resynced'
                  ? 'Realtime: resynced'
                : collabStatus === 'connecting'
                  ? 'Realtime: connecting'
                  : 'Realtime: degraded'}
            </span>
            <span
              className={`rounded px-2 py-0.5 ${
                localDraftStatus === 'dirty'
                  ? 'bg-amber-100 text-amber-700'
                  : localDraftStatus === 'recovered'
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-gray-100 text-gray-500'
              }`}
              title="Local draft status">
              {localDraftStatus === 'dirty'
                ? 'Local draft: unsynced'
                : localDraftStatus === 'recovered'
                  ? 'Local draft: recovered'
                  : 'Local draft: clean'}
            </span>
          </div>
        </div>

        {/* Row 2: tools */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1 flex-wrap">

            <button
              onClick={() => setMode('read')}
              title="Read mode (Esc)"
              className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'read' ? 'bg-indigo-100 ring-2 ring-indigo-400 text-indigo-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              ☝️ Read
            </button>

            <button
              onClick={() => setMode('select')}
              disabled={!konvaReady}
              title="Select shapes (s)"
              className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'select' ? 'bg-indigo-100 ring-2 ring-indigo-400 text-indigo-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40'}`}>
              🧲 Select
            </button>

            <button
              onClick={() => setMode('pen')}
              disabled={!konvaReady}
              title="Freehand pen (p)"
              className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'pen' ? 'bg-indigo-100 ring-2 ring-indigo-400 text-indigo-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40'}`}>
              ✏️ Pen
            </button>

            <button
              onClick={() => setMode('rect')}
              disabled={!konvaReady}
              title="Rectangle box (r)"
              className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'rect' ? 'bg-indigo-100 ring-2 ring-indigo-400 text-indigo-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40'}`}>
              ▭ Box
            </button>

            <button
              onClick={() => setMode('arrow')}
              disabled={!konvaReady}
              title="Arrow (a)"
              className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'arrow' ? 'bg-indigo-100 ring-2 ring-indigo-400 text-indigo-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40'}`}>
              → Arrow
            </button>

            <button
              onClick={() => setMode('erase')}
              disabled={!konvaReady}
              title="Eraser — hover to erase shapes (d)"
              className={`px-3 py-1.5 rounded-lg text-sm transition ${mode === 'erase' ? 'bg-red-100 ring-2 ring-red-400 text-red-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40'}`}>
              🧹 Erase
            </button>

            {isDrawMode && (
              <div className="flex items-center gap-1 pl-2 border-l border-gray-200">
                {['#e53e3e', '#3182ce', '#38a169', '#d69e2e', '#000000'].map((c) => (
                  <button
                    key={c}
                    title={c}
                    onClick={() => setStrokeColor(c)}
                    className={`w-6 h-6 rounded-full border-2 transition ${strokeColor === c ? 'border-gray-800 scale-110' : 'border-transparent hover:border-gray-400'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            )}

            <div className="w-px h-6 bg-gray-200 mx-1" />

            <button
              onClick={() => { setMode('highlight'); if (hasPendingSelection) commitHighlight(); }}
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

            <div className="flex items-center gap-1">
              {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((color) => (
                <button
                  key={color}
                  title={color}
                  onClick={() => setActiveColor(color)}
                  className={`w-5 h-5 rounded-full border-2 transition ${activeColor === color ? 'border-gray-800 scale-110' : 'border-transparent hover:border-gray-400'}`}
                  style={{ backgroundColor: HIGHLIGHT_COLORS[color] }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 mr-2 border-r border-gray-200 pr-2">
              <button
                onClick={onViewTop}
                title="Jump to top (1)"
                className="px-2 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
                Top
              </button>
              <button
                onClick={onViewMiddle}
                title="Jump to middle (2)"
                className="px-2 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
                Mid
              </button>
              <button
                onClick={onViewBottom}
                title="Jump to bottom (3)"
                className="px-2 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
                Bottom
              </button>
              <button
                onClick={onViewReset}
                title="Reset view (0)"
                className="px-2 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
                Reset
              </button>
              <span className="ml-1 text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded" title="Current viewport">
                {viewLabel}
              </span>
            </div>
            <button
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className="px-3 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition">
              ↩ Undo
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Shift+Z)"
              className="px-3 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition">
              ↪ Redo
            </button>
            <div className="flex items-center gap-1 mx-1 border-r border-gray-200 pr-2">
              <button
                onClick={onDuplicate}
                disabled={!hasSelection}
                title="Duplicate selected (Ctrl/Cmd+D)"
                className="px-2 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition">
                Duplicate
              </button>
              <button
                onClick={onBringToFront}
                disabled={!hasSelection}
                title="Bring selected to front"
                className="px-2 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition">
                Front
              </button>
              <button
                onClick={onSendToBack}
                disabled={!hasSelection}
                title="Send selected to back"
                className="px-2 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition">
                Back
              </button>
              <button
                onClick={onDeleteSelection}
                disabled={!hasSelection}
                title="Delete selected"
                className="px-2 py-1.5 rounded-lg text-sm bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed transition">
                Delete
              </button>
            </div>
            <button
              disabled={saveStatus === 'saving'}
              onClick={onSave}
              className={`px-4 py-2 rounded-lg transition text-sm ${
                saveStatus === 'saving' ? 'bg-indigo-400 text-white cursor-wait' :
                saveStatus === 'saved'  ? 'bg-green-600 text-white' :
                saveStatus === 'error'  ? 'bg-red-600 text-white' :
                'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}>
              {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? '✓ Saved' : saveStatus === 'error' ? 'Error!' : 'Save'}
            </button>
            <button
              onClick={() => setShowHelp((v) => !v)}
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
            <span><kbd className="bg-white border border-gray-300 rounded px-1">s</kbd> Select shapes</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">h</kbd> Highlight mode</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">p</kbd> Freehand pen</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">r</kbd> Rectangle box</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">a</kbd> Arrow</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">Del</kbd> Delete selected shape</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">Ctrl Z</kbd> Undo last action</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">Ctrl Shift Z</kbd> Redo last action</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">1/2/3/0</kbd> View top/mid/bottom/reset</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">Space + Drag</kbd> Hand-pan viewport</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">Ctrl D</kbd> Duplicate selected shape</span>
            <span><kbd className="bg-white border border-gray-300 rounded px-1">Arrows / Shift+Arrows</kbd> Nudge selected (1px / 10px)</span>
            <span className="col-span-2 text-gray-400 pt-1">
              Select text then click Highlight (or press h) to apply. Draw by clicking and dragging on the page.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
