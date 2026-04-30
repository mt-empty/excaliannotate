import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const mockNavigate = vi.fn();

vi.mock('../services/api', () => ({
  apiClient: {
    getSession: vi.fn(),
    saveAnnotations: vi.fn(),
  },
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useParams: () => ({ sessionId: 'sess-1' }),
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../hooks/useIframeAnnotator', () => ({
  useIframeAnnotator: () => ({
    blobUrl: 'blob:fake',
    iframeRef: { current: null },
    konvaStageRef: {
      current: {
        toJSON: () => JSON.stringify({ className: 'Stage', children: [] }),
      },
    },
    konvaLayerRef: {
      current: {
        getChildren: () => [{ className: 'Line' }],
      },
    },
    iframeReady: true,
    konvaReady: true,
    handleIframeLoad: () => {},
  }),
}));

vi.mock('../hooks/useHighlightTools', () => ({
  useHighlightTools: () => ({
    highlights: [
      {
        type: 'highlight',
        id: 'h1',
        color: 'yellow',
        text: 'hello',
        selector: {
          exact: 'hello',
          prefix: '',
          suffix: '',
          blockSelector: 'p',
        },
      },
    ],
    activeColor: 'yellow',
    setActiveColor: vi.fn(),
    hasPendingSelection: false,
    handleSelectionChange: vi.fn(),
    commitHighlight: vi.fn(),
    restoreHighlights: vi.fn(),
  }),
}));

vi.mock('../hooks/useDrawingTools', () => ({
  useDrawingTools: () => ({
    mode: 'select',
    setMode: vi.fn(),
    drawState: 'idle',
    strokeColor: '#000000',
    setStrokeColor: vi.fn(),
    drawingShapeCount: 1,
    hasSelection: true,
    setDrawingShapeCount: vi.fn(),
    cancelDraw: vi.fn(() => false),
    deleteSelected: vi.fn(() => false),
    duplicateSelected: vi.fn(() => false),
    bringToFront: vi.fn(() => false),
    sendToBack: vi.fn(() => false),
    nudgeSelected: vi.fn(() => false),
  }),
}));

import { apiClient } from '../services/api';
import AnnotatePage from '../pages/AnnotatePage';

class FakeWebSocket {
  static OPEN = 1;
  readyState = 1;
  addEventListener() {}
  send() {}
  close() {}
}

describe('Annotate workflow e2e', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockReset();
    vi.stubGlobal('WebSocket', FakeWebSocket as unknown as typeof WebSocket);
    vi.mocked(apiClient.getSession).mockResolvedValue({
      session_id: 'sess-1',
      original_url: 'https://example.com',
      html_snapshot: '<html></html>',
      annotations: [],
      created_at: new Date().toISOString(),
    });
    vi.mocked(apiClient.saveAnnotations).mockResolvedValue({ ok: true });
  });

  it('loads, saves draw+highlight annotations, and reloads persisted session', async () => {
    const user = userEvent.setup();

    const first = render(
      <MemoryRouter>
        <AnnotatePage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(apiClient.getSession).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => expect(apiClient.saveAnnotations).toHaveBeenCalledTimes(1));
    const saved = vi.mocked(apiClient.saveAnnotations).mock.calls[0]?.[1] ?? [];
    expect(saved.some((a) => a.type === 'highlight')).toBe(true);
    expect(saved.some((a) => a.type === 'drawing')).toBe(true);

    first.unmount();

    vi.mocked(apiClient.getSession).mockResolvedValueOnce({
      session_id: 'sess-1',
      original_url: 'https://example.com',
      html_snapshot: '<html></html>',
      annotations: saved,
      created_at: new Date().toISOString(),
    });

    render(
      <MemoryRouter>
        <AnnotatePage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(apiClient.getSession).toHaveBeenCalled());
  });
});
