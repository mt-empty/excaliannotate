import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { AnnotateToolbar } from '../components/annotate/AnnotateToolbar';

const baseProps = {
  mode: 'read' as const,
  setMode: vi.fn(),
  konvaReady: true,
  strokeColor: '#000000',
  setStrokeColor: vi.fn(),
  drawingShapeCount: 0,
  activeColor: 'yellow' as const,
  setActiveColor: vi.fn(),
  hasPendingSelection: false,
  commitHighlight: vi.fn(),
  highlightCount: 0,
  saveStatus: 'idle' as const,
  localDraftStatus: 'none' as const,
  onSave: vi.fn(),
  onUndo: vi.fn(),
  onRedo: vi.fn(),
  canUndo: false,
  canRedo: false,
  hasSelection: false,
  onDuplicate: vi.fn(),
  onBringToFront: vi.fn(),
  onSendToBack: vi.fn(),
  onDeleteSelection: vi.fn(),
  viewLabel: 'Top',
  onViewTop: vi.fn(),
  onViewMiddle: vi.fn(),
  onViewBottom: vi.fn(),
  onViewReset: vi.fn(),
  showHelp: false,
  setShowHelp: vi.fn(),
  session: {
    session_id: 's1',
    original_url: 'https://example.com',
    html_snapshot: '<html></html>',
    annotations: [],
    created_at: new Date().toISOString(),
  },
  onNavigateHome: vi.fn(),
  participantCount: 1,
  collabStatus: 'connected' as const,
};

describe('AnnotateToolbar interactions', () => {
  test('switches modes from toolbar controls', async () => {
    const user = userEvent.setup();
    const setMode = vi.fn();

    render(<AnnotateToolbar {...baseProps} setMode={setMode} />);

    await user.click(screen.getByRole('button', { name: /select/i }));
    await user.click(screen.getByRole('button', { name: /pen/i }));

    expect(setMode).toHaveBeenCalledWith('select');
    expect(setMode).toHaveBeenCalledWith('pen');
  });

  test('respects undo/redo disabled states and save button status', () => {
    render(
      <AnnotateToolbar
        {...baseProps}
        saveStatus="saving"
        canUndo={false}
        canRedo={false}
      />,
    );

    expect(screen.getByRole('button', { name: /undo/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /redo/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled();
  });
});
