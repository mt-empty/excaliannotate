import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LandingPage from '../pages/LandingPage';

// ─── Mock the api client ───────────────────────────────────────────────────────

vi.mock('../services/api', () => ({
  apiClient: {
    createSession: vi.fn(),
  },
}));

// Import AFTER mock so we get the mocked instance
import { apiClient } from '../services/api';

// ─── Mock react-router-dom's navigate ─────────────────────────────────────────

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function renderPage() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

function urlInput() {
  return screen.getByRole('textbox');
}

function submitButton() {
  return screen.getByRole('button', { name: /annotate/i });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
});

describe('LandingPage URL validation', () => {
  it('shows "Please enter a URL" for an empty submission', async () => {
    renderPage();
    await userEvent.click(submitButton());
    expect(screen.getByText('Please enter a URL')).toBeInTheDocument();
    expect(apiClient.createSession).not.toHaveBeenCalled();
  });

  it('shows "Please enter a URL" for whitespace-only input', async () => {
    renderPage();
    await userEvent.type(urlInput(), '   ');
    await userEvent.click(submitButton());
    expect(screen.getByText('Please enter a URL')).toBeInTheDocument();
    expect(apiClient.createSession).not.toHaveBeenCalled();
  });

  it('shows a scheme error for a bare hostname', async () => {
    renderPage();
    await userEvent.type(urlInput(), 'example.com');
    await userEvent.click(submitButton());
    expect(screen.getByText(/scheme/i)).toBeInTheDocument();
    expect(apiClient.createSession).not.toHaveBeenCalled();
  });

  it('calls createSession with the URL for a valid https URL', async () => {
    vi.mocked(apiClient.createSession).mockResolvedValue({ session_id: 'sess-1' });
    renderPage();
    await userEvent.type(urlInput(), 'https://example.com');
    await userEvent.click(submitButton());
    await waitFor(() => expect(apiClient.createSession).toHaveBeenCalledWith('https://example.com'));
  });

  it('calls createSession with a trimmed URL when input has surrounding whitespace', async () => {
    vi.mocked(apiClient.createSession).mockResolvedValue({ session_id: 'sess-2' });
    renderPage();
    await userEvent.type(urlInput(), '  https://example.com  ');
    await userEvent.click(submitButton());
    await waitFor(() =>
      expect(apiClient.createSession).toHaveBeenCalledWith('https://example.com'),
    );
  });

  it('navigates to /annotate/<session_id> on success', async () => {
    vi.mocked(apiClient.createSession).mockResolvedValue({ session_id: 'sess-nav' });
    renderPage();
    await userEvent.type(urlInput(), 'https://example.com');
    await userEvent.click(submitButton());
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/annotate/sess-nav'));
  });

  it('displays an error message when the API rejects', async () => {
    vi.mocked(apiClient.createSession).mockRejectedValue(new Error('Server exploded'));
    renderPage();
    await userEvent.type(urlInput(), 'https://example.com');
    await userEvent.click(submitButton());
    await waitFor(() => expect(screen.getByText('Server exploded')).toBeInTheDocument());
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
