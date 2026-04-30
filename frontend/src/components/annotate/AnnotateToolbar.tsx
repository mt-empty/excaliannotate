import type { GetSessionResponse } from '../../services/schemas';
import { HIGHLIGHT_COLORS, type HighlightColor, type ToolMode } from '../../lib/annotate-utils';
import {
  HandIcon, SelectionIcon, FreedrawIcon, RectangleIcon, ArrowIcon, EraserIcon,
  HighlightIcon, UndoIcon, RedoIcon, TrashIcon, DuplicateIcon, BringToFrontIcon,
  SendToBackIcon, HelpIcon, SaveIcon, HomeIcon,
  ScrollTopIcon, ScrollMiddleIcon, ScrollBottomIcon, ResetIcon,
} from './AnnotateIcons';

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
    <div className="sticky top-0 z-50 bg-white shadow-panel" style={{ boxShadow: 'var(--shadow-panel)' }}>
      <div className="max-w-full px-4 py-3">

        {/* Top metadata row */}
        <div className="flex items-center justify-between gap-2 mb-3 min-w-0 pb-3" style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onNavigateHome}
              className="flex-shrink-0 p-1.5 rounded text-[#7A7A7A] hover:text-[#D9A574] hover:bg-[#F5F3F0] transition"
              aria-label="Back to Home"
              title="Back to Home">
              <HomeIcon size={18} />
            </button>
            <span className="text-[#DDD8D3]">|</span>
            <a
              href={session.original_url}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate text-sm text-[#D9A574] hover:text-[#C19A6B] hover:underline min-w-0 font-medium"
              title={session.original_url}>
              {session.original_url.replace(/^https?:\/\//, '').slice(0, 50)}
              {session.original_url.length > 56 ? '…' : ''}
            </a>
          </div>

          {/* Right-side status indicators */}
          <div className="flex items-center gap-4 flex-shrink-0">
            {/* Annotation counts */}
            {(highlightCount > 0 || drawingShapeCount > 0) && (
              <div className="text-sm text-[#6B6B6B] font-medium">
                {highlightCount > 0 && `${highlightCount}h`}
                {highlightCount > 0 && drawingShapeCount > 0 && ' '}
                {drawingShapeCount > 0 && `${drawingShapeCount}s`}
              </div>
            )}
            
            {/* Captured date */}
            <div className="text-xs text-[#7A7A7A]" title={new Date(session.created_at).toLocaleString()}>
              {new Date(session.created_at).toLocaleDateString()}
            </div>

            {/* Participant count */}
            <div className="flex items-center gap-1 text-sm text-[#6B6B6B]" title="Room presence">
              <span className="text-lg">👥</span>
              <span className="font-medium">{participantCount}</span>
            </div>

            {/* Collaboration status */}
            <div
              className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${
                collabStatus === 'connected'
                  ? 'bg-green-50 text-green-700'
                  : collabStatus === 'resynced'
                    ? 'bg-[#E8F3FF] text-[#4A7BA7]'
                  : collabStatus === 'connecting'
                    ? 'bg-[#F5F3F0] text-[#6B6B6B]'
                    : 'bg-[#FFE5D0] text-[#A84A4A]'
              }`}
              title="Realtime collaboration status">
              <span className={`w-2 h-2 rounded-full ${
                collabStatus === 'connected' ? 'bg-green-600' :
                collabStatus === 'resynced' ? 'bg-[#4A7BA7]' :
                collabStatus === 'connecting' ? 'bg-[#7A7A7A]' :
                'bg-[#A84A4A]'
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
                    ? 'bg-[#FFF8E5] text-[#A87A3A]'
                    : 'bg-[#E8F3FF] text-[#4A7BA7]'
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
          <div className="flex items-center gap-1 pl-2 border-l border-[#E8E6E1]">
            <button
              onClick={() => setMode('read')}
              title="Read mode (Esc)"
              aria-label="Read mode"
              className={`p-2 rounded-md transition ${
                mode === 'read'
                  ? 'bg-[#E8D7C3] text-[#4A4A4A]'
                  : 'bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD]'
              }`}>
              <HandIcon />
            </button>

            <button
              onClick={() => setMode('select')}
              disabled={!konvaReady}
              title="Select shapes (s)"
              aria-label="Select"
              className={`p-2 rounded-md transition disabled:opacity-50 ${
                mode === 'select'
                  ? 'bg-[#E8D7C3] text-[#4A4A4A]'
                  : 'bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD]'
              }`}>
              <SelectionIcon />
            </button>

            <button
              onClick={() => setMode('pen')}
              disabled={!konvaReady}
              title="Freehand pen (p)"
              aria-label="Pen"
              className={`p-2 rounded-md transition disabled:opacity-50 ${
                mode === 'pen'
                  ? 'bg-[#E8D7C3] text-[#4A4A4A]'
                  : 'bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD]'
              }`}>
              <FreedrawIcon />
            </button>

            <button
              onClick={() => setMode('rect')}
              disabled={!konvaReady}
              title="Rectangle box (r)"
              aria-label="Rectangle"
              className={`p-2 rounded-md transition disabled:opacity-50 ${
                mode === 'rect'
                  ? 'bg-[#E8D7C3] text-[#4A4A4A]'
                  : 'bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD]'
              }`}>
              <RectangleIcon />
            </button>

            <button
              onClick={() => setMode('arrow')}
              disabled={!konvaReady}
              title="Arrow (a)"
              aria-label="Arrow"
              className={`p-2 rounded-md transition disabled:opacity-50 ${
                mode === 'arrow'
                  ? 'bg-[#E8D7C3] text-[#4A4A4A]'
                  : 'bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD]'
              }`}>
              <ArrowIcon />
            </button>

            <button
              onClick={() => setMode('erase')}
              disabled={!konvaReady}
              title="Eraser — hover to erase shapes (d)"
              aria-label="Erase"
              className={`p-2 rounded-md transition disabled:opacity-50 ${
                mode === 'erase'
                  ? 'bg-[#FFE5D0] text-[#A84A4A]'
                  : 'bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD]'
              }`}>
              <EraserIcon />
            </button>
          </div>

          {/* Section 2: Color pickers */}
          {isDrawMode && (
            <div className="flex items-center gap-2 pl-4 border-l border-[#E8E6E1]">
              <span className="text-xs text-[#7A7A7A] font-medium">Color:</span>
              {['#e53e3e', '#3b82f6', '#10b981', '#f59e0b', '#000000'].map((c) => (
                <button
                  key={c}
                  title={`Draw color ${c}`}
                  onClick={() => setStrokeColor(c)}
                  className={`w-6 h-6 rounded-full border-2 transition ${
                    strokeColor === c ? 'border-[#4A4A4A] scale-110 shadow-md ring-2 ring-[#D9A574]' : 'border-[#DDD8D3] hover:border-[#C9C2B8]'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          )}

          {/* Highlight tool and colors */}
          <div className="flex items-center gap-2 pl-4 border-l border-[#E8E6E1]">
            <button
              onClick={() => { setMode('highlight'); if (hasPendingSelection) commitHighlight(); }}
              disabled={mode !== 'highlight' && !hasPendingSelection}
              title="Highlight selected text (h)"
              aria-label="Highlight"
              className={`p-2 rounded-md transition
                ${hasPendingSelection
                  ? 'ring-2 ring-offset-1 ring-[#D9A574] cursor-pointer'
                  : mode === 'highlight'
                    ? 'bg-[#E8D7C3] text-[#4A4A4A]'
                    : 'bg-[#F5F3F0] text-[#AEA9A2] cursor-not-allowed opacity-50'}`}
              style={hasPendingSelection ? { backgroundColor: HIGHLIGHT_COLORS[activeColor], color: '#000' } : {}}>
              <HighlightIcon />
            </button>

            {/* Highlight color palette */}
            <div className="flex items-center gap-1">
              {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((color) => (
                <button
                  key={color}
                  title={`Highlight color: ${color}`}
                  onClick={() => setActiveColor(color)}
                  className={`w-5 h-5 rounded-full border-2 transition ${
                    activeColor === color ? 'border-[#4A4A4A] scale-110 ring-2 ring-[#D9A574]' : 'border-[#DDD8D3] hover:border-[#C9C2B8]'
                  }`}
                  style={{ backgroundColor: HIGHLIGHT_COLORS[color] }}
                />
              ))}
            </div>
          </div>

          {/* Section 3: History */}
          <div className="flex items-center gap-1 pl-4 border-l border-[#E8E6E1]">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className={`p-2 rounded-md transition ${
                canUndo
                  ? 'bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD]'
                  : 'bg-[#F9F8F6] text-[#AEA9A2] cursor-not-allowed opacity-50'
              }`}>
              <UndoIcon />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
              className={`p-2 rounded-md transition ${
                canRedo
                  ? 'bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD]'
                  : 'bg-[#F9F8F6] text-[#AEA9A2] cursor-not-allowed opacity-50'
              }`}>
              <RedoIcon />
            </button>
          </div>

          {/* Section 4: Viewport controls */}
          <div className="flex items-center gap-1 pl-4 border-l border-[#E8E6E1]">
            <button
              onClick={onViewTop}
              title="Jump to top (1)"
              aria-label="Scroll to top"
              className="p-1.5 rounded-md bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD] transition">
              <ScrollTopIcon />
            </button>
            <button
              onClick={onViewMiddle}
              title="Jump to middle (2)"
              aria-label="Scroll to middle"
              className="p-1.5 rounded-md bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD] transition">
              <ScrollMiddleIcon />
            </button>
            <button
              onClick={onViewBottom}
              title="Jump to bottom (3)"
              aria-label="Scroll to bottom"
              className="p-1.5 rounded-md bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD] transition">
              <ScrollBottomIcon />
            </button>
            <button
              onClick={onViewReset}
              title="Reset view (0)"
              aria-label="Reset view"
              className="p-1.5 rounded-md bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD] transition">
              <ResetIcon />
            </button>
          </div>

          {/* Section 5: Quick actions (only in select mode) */}
          {mode === 'select' && hasSelection && (
            <div className="flex items-center gap-1 pl-4 border-l border-[#E8E6E1]">
              <button
                onClick={onDuplicate}
                title="Duplicate selected (Ctrl+D)"
                aria-label="Duplicate"
                className="p-2 rounded-md bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD] transition">
                <DuplicateIcon />
              </button>
              <button
                onClick={onBringToFront}
                title="Bring to front"
                aria-label="Bring to front"
                className="p-2 rounded-md bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD] transition">
                <BringToFrontIcon />
              </button>
              <button
                onClick={onSendToBack}
                title="Send to back"
                aria-label="Send to back"
                className="p-2 rounded-md bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#EAE5DD] transition">
                <SendToBackIcon />
              </button>
              <button
                onClick={onDeleteSelection}
                title="Delete selected"
                aria-label="Delete"
                className="p-2 rounded-md bg-[#FFE5D0] text-[#A84A4A] hover:bg-[#FFDAB8] transition">
                <TrashIcon />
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
              aria-label={saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? 'Saved' : saveStatus === 'error' ? 'Save error' : 'Save'}
              title={saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? 'Saved' : saveStatus === 'error' ? 'Error — try again' : 'Save (Ctrl+S)'}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-md font-medium text-sm transition ${
                saveStatus === 'saving'
                  ? 'bg-[#E8D7C3] text-[#4A4A4A] cursor-wait opacity-75'
                  : saveStatus === 'saved'
                    ? 'bg-green-100 text-green-700'
                    : saveStatus === 'error'
                      ? 'bg-[#FFE5D0] text-[#A84A4A]'
                      : 'bg-[#E8D7C3] text-[#4A4A4A] hover:bg-[#E0CCB5]'
              }`}>
              <SaveIcon size={16} />
              <span>{saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? 'Saved' : saveStatus === 'error' ? 'Error' : 'Save'}</span>
            </button>

            <button
              onClick={() => setShowHelp((v) => !v)}
              aria-label="Keyboard shortcuts"
              className={`p-2 rounded-md transition border ${
                showHelp
                  ? 'bg-[#F5F3F0] border-[#D9A574] text-[#D9A574]'
                  : 'border-[#DDD8D3] text-[#7A7A7A] hover:border-[#C9C2B8] hover:bg-[#F9F8F6]'
              }`}
              title="Keyboard shortcuts">
              <HelpIcon size={18} />
            </button>
          </div>
        </div>

        {/* Help panel */}
        {showHelp && (
          <div className="mt-4 p-4 bg-[#F9F8F6] rounded-lg text-xs text-[#6B6B6B]" style={{ boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.06)' }}>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              <div>
                <div className="font-semibold text-[#4A4A4A] mb-2">Tools</div>
                <div className="space-y-1">
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">Esc</kbd> Read</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">s</kbd> Select</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">p</kbd> Pen</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">r</kbd> Box</div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-[#4A4A4A] mb-2">Drawing</div>
                <div className="space-y-1">
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">a</kbd> Arrow</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">d</kbd> Erase</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">h</kbd> Highlight</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">Del</kbd> Delete</div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-[#4A4A4A] mb-2">Edit</div>
                <div className="space-y-1">
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">Ctrl Z</kbd> Undo</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">Ctrl ⇧ Z</kbd> Redo</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">Ctrl D</kbd> Duplicate</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">↑/↓/←/→</kbd> Nudge</div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-[#4A4A4A] mb-2">View</div>
                <div className="space-y-1">
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">1</kbd> Top</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">2</kbd> Mid</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">3</kbd> Bot</div>
                  <div><kbd className="bg-white border border-[#DDD8D3] rounded px-1.5 py-0.5 text-xs font-mono text-[#4A4A4A]">Space+Drag</kbd> Pan</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
