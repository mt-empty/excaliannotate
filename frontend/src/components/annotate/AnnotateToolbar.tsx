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
  onViewTop, onViewMiddle, onViewBottom, onViewReset,
  showHelp, setShowHelp,
  session, onNavigateHome,
  participantCount, collabStatus,
}: AnnotateToolbarProps) {
  const isDrawMode = mode === 'pen' || mode === 'rect' || mode === 'arrow';

  return (
    <div className="sticky top-0 z-50 bg-white border-b border-gray-100 shadow-sm">
      <div className="max-w-full px-4 py-3">

        {/* Top metadata row */}
        <div className="flex items-center justify-between gap-2 mb-3 min-w-0 pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onNavigateHome}
              className="flex-shrink-0 px-2 py-1 rounded text-sm text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition"
              title="Back to Home">
              ← Home
            </button>
            <span className="text-gray-200">|</span>
            <a
              href={session.original_url}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate text-sm text-blue-600 hover:text-blue-700 hover:underline min-w-0 font-medium"
              title={session.original_url}>
              {session.original_url.replace(/^https?:\/\//, '').slice(0, 50)}
              {session.original_url.length > 56 ? '…' : ''}
            </a>
          </div>

          {/* Right-side status indicators */}
          <div className="flex items-center gap-4 flex-shrink-0">
            {/* Annotation counts */}
            {(highlightCount > 0 || drawingShapeCount > 0) && (
              <div className="text-sm text-gray-600 font-medium">
                {highlightCount > 0 && `${highlightCount}h`}
                {highlightCount > 0 && drawingShapeCount > 0 && ' '}
                {drawingShapeCount > 0 && `${drawingShapeCount}s`}
              </div>
            )}
            
            {/* Captured date */}
            <div className="text-xs text-gray-500" title={new Date(session.created_at).toLocaleString()}>
              {new Date(session.created_at).toLocaleDateString()}
            </div>

            {/* Participant count */}
            <div className="flex items-center gap-1 text-sm text-gray-600" title="Room presence">
              <span className="text-lg">👥</span>
              <span className="font-medium">{participantCount}</span>
            </div>

            {/* Collaboration status */}
            <div
              className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${
                collabStatus === 'connected'
                  ? 'bg-green-50 text-green-700'
                  : collabStatus === 'resynced'
                    ? 'bg-blue-50 text-blue-700'
                  : collabStatus === 'connecting'
                    ? 'bg-gray-100 text-gray-600'
                    : 'bg-red-50 text-red-700'
              }`}
              title="Realtime collaboration status">
              <span className={`w-2 h-2 rounded-full ${
                collabStatus === 'connected' ? 'bg-green-600' :
                collabStatus === 'resynced' ? 'bg-blue-600' :
                collabStatus === 'connecting' ? 'bg-gray-400' :
                'bg-red-600'
              }`}></span>
              {collabStatus === 'connecting' ? 'Connecting…' :
               collabStatus === 'connected' ? 'Connected' :
               collabStatus === 'resynced' ? 'Resynced' : 'Offline'}
            </div>

            {/* Local draft status */}
            {localDraftStatus !== 'none' && (
              <div
                className={`text-xs font-medium px-2 py-1 rounded ${
                  localDraftStatus === 'dirty'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-blue-50 text-blue-700'
                }`}
                title="Local draft status">
                {localDraftStatus === 'dirty' ? 'Draft' : 'Recovered'}
              </div>
            )}
          </div>
        </div>

        {/* Main toolbar sections */}
        <div className="flex items-center gap-6 flex-wrap">
          
          {/* Section 1: Tool selection */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setMode('read')}
              title="Read mode (Esc)"
              className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                mode === 'read'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}>
              Read
            </button>

            <button
              onClick={() => setMode('select')}
              disabled={!konvaReady}
              title="Select shapes (s)"
              className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                mode === 'select'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-50'
              }`}>
              Select
            </button>

            <button
              onClick={() => setMode('pen')}
              disabled={!konvaReady}
              title="Freehand pen (p)"
              className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                mode === 'pen'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-50'
              }`}>
              Pen
            </button>

            <button
              onClick={() => setMode('rect')}
              disabled={!konvaReady}
              title="Rectangle box (r)"
              className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                mode === 'rect'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-50'
              }`}>
              Box
            </button>

            <button
              onClick={() => setMode('arrow')}
              disabled={!konvaReady}
              title="Arrow (a)"
              className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                mode === 'arrow'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-50'
              }`}>
              Arrow
            </button>

            <button
              onClick={() => setMode('erase')}
              disabled={!konvaReady}
              title="Eraser — hover to erase shapes (d)"
              className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                mode === 'erase'
                  ? 'bg-red-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-50'
              }`}>
              Erase
            </button>
          </div>

          {/* Section 2: Color pickers */}
          {isDrawMode && (
            <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
              <span className="text-xs text-gray-500 font-medium">Color:</span>
              {['#e53e3e', '#3b82f6', '#10b981', '#f59e0b', '#000000'].map((c) => (
                <button
                  key={c}
                  title={`Draw color ${c}`}
                  onClick={() => setStrokeColor(c)}
                  className={`w-6 h-6 rounded-full border-2 transition ${
                    strokeColor === c ? 'border-gray-800 scale-110 shadow-md' : 'border-gray-300 hover:border-gray-600'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          )}

          {/* Highlight tool and colors */}
          <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
            <button
              onClick={() => { setMode('highlight'); if (hasPendingSelection) commitHighlight(); }}
              disabled={mode !== 'highlight' && !hasPendingSelection}
              title="Highlight selected text (h)"
              className={`px-3 py-2 rounded-md text-sm font-medium transition
                ${hasPendingSelection
                  ? 'ring-2 ring-offset-1 ring-gray-400 cursor-pointer'
                  : mode === 'highlight'
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-50'}`}
              style={hasPendingSelection ? { backgroundColor: HIGHLIGHT_COLORS[activeColor], color: '#000' } : {}}>
              Highlight
            </button>

            {/* Highlight color palette */}
            <div className="flex items-center gap-1">
              {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((color) => (
                <button
                  key={color}
                  title={`Highlight color: ${color}`}
                  onClick={() => setActiveColor(color)}
                  className={`w-5 h-5 rounded-full border-2 transition ${
                    activeColor === color ? 'border-gray-800 scale-110' : 'border-gray-300 hover:border-gray-600'
                  }`}
                  style={{ backgroundColor: HIGHLIGHT_COLORS[color] }}
                />
              ))}
            </div>
          </div>

          {/* Section 3: History */}
          <div className="flex items-center gap-1 pl-4 border-l border-gray-200">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                canUndo
                  ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  : 'bg-gray-50 text-gray-400 cursor-not-allowed opacity-50'
              }`}>
              ↩ Undo
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Shift+Z)"
              className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                canRedo
                  ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  : 'bg-gray-50 text-gray-400 cursor-not-allowed opacity-50'
              }`}>
              ↪ Redo
            </button>
          </div>

          {/* Section 4: Viewport controls */}
          <div className="flex items-center gap-1 pl-4 border-l border-gray-200">
            <button
              onClick={onViewTop}
              title="Jump to top (1)"
              className="px-2 py-2 rounded-md text-xs bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
              Top
            </button>
            <button
              onClick={onViewMiddle}
              title="Jump to middle (2)"
              className="px-2 py-2 rounded-md text-xs bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
              Mid
            </button>
            <button
              onClick={onViewBottom}
              title="Jump to bottom (3)"
              className="px-2 py-2 rounded-md text-xs bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
              Bot
            </button>
            <button
              onClick={onViewReset}
              title="Reset view (0)"
              className="px-2 py-2 rounded-md text-xs bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
              Reset
            </button>
          </div>

          {/* Section 5: Quick actions (only in select mode) */}
          {mode === 'select' && hasSelection && (
            <div className="flex items-center gap-1 pl-4 border-l border-gray-200">
              <button
                onClick={onDuplicate}
                title="Duplicate selected (Ctrl+D)"
                className="px-3 py-2 rounded-md text-sm font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
                Duplicate
              </button>
              <button
                onClick={onBringToFront}
                title="Bring to front"
                className="px-3 py-2 rounded-md text-sm font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
                Front
              </button>
              <button
                onClick={onSendToBack}
                title="Send to back"
                className="px-3 py-2 rounded-md text-sm font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 transition">
                Back
              </button>
              <button
                onClick={onDeleteSelection}
                title="Delete selected"
                className="px-3 py-2 rounded-md text-sm font-medium bg-red-50 text-red-700 hover:bg-red-100 transition">
                Delete
              </button>
            </div>
          )}

          {/* Spacer */}
          <div className="flex-1" />

          {/* Section 6: Right-aligned actions */}
          <div className="flex items-center gap-2">
            <button
              disabled={saveStatus === 'saving'}
              onClick={onSave}
              className={`px-4 py-2 rounded-md font-medium text-sm transition ${
                saveStatus === 'saving'
                  ? 'bg-blue-400 text-white cursor-wait'
                  : saveStatus === 'saved'
                    ? 'bg-green-600 text-white'
                    : saveStatus === 'error'
                      ? 'bg-red-600 text-white'
                      : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}>
              {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? '✓ Saved' : saveStatus === 'error' ? 'Error' : 'Save'}
            </button>

            <button
              onClick={() => setShowHelp((v) => !v)}
              className={`w-8 h-8 rounded-md text-sm font-bold transition border ${
                showHelp
                  ? 'bg-blue-100 border-blue-400 text-blue-700'
                  : 'border-gray-300 text-gray-500 hover:border-gray-400 hover:bg-gray-50'
              }`}
              title="Keyboard shortcuts">
              ?
            </button>
          </div>
        </div>

        {/* Help panel */}
        {showHelp && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200 text-xs text-gray-700">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              <div>
                <div className="font-semibold text-gray-900 mb-2">Tools</div>
                <div className="space-y-1">
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">Esc</kbd> Read</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">s</kbd> Select</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">p</kbd> Pen</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">r</kbd> Box</div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-gray-900 mb-2">Drawing</div>
                <div className="space-y-1">
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">a</kbd> Arrow</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">d</kbd> Erase</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">h</kbd> Highlight</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">Del</kbd> Delete</div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-gray-900 mb-2">Edit</div>
                <div className="space-y-1">
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">Ctrl Z</kbd> Undo</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">Ctrl ⇧ Z</kbd> Redo</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">Ctrl D</kbd> Duplicate</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">↑/↓/←/→</kbd> Nudge</div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-gray-900 mb-2">View</div>
                <div className="space-y-1">
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">1</kbd> Top</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">2</kbd> Mid</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">3</kbd> Bot</div>
                  <div><kbd className="bg-white border border-gray-300 rounded px-1.5 py-0.5 text-xs font-mono">Space+Drag</kbd> Pan</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
