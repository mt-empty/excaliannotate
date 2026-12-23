import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { renderAnnotate } from '../pages/annotate';
import { apiClient } from '../services/api';

const tick = () => new Promise((r) => setTimeout(r));
let outlet: HTMLElement;

beforeEach(() => {
  outlet = document.createElement('div');
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('annotate page', () => {
  it('loads the snapshot into the iframe and revokes the blob on cleanup', async () => {
    vi.spyOn(apiClient, 'getSession').mockResolvedValue({
      session_id: 's1',
      original_url: 'https://example.com/post',
      html_snapshot: '<p>hi</p>',
      annotations: [],
      created_at: '',
    });
    const cleanup = renderAnnotate(outlet, 's1');
    await tick();
    expect(outlet.querySelector('.source')!.textContent).toBe('example.com');
    expect(outlet.querySelector('iframe')!.getAttribute('src')).toBe('blob:x');
    cleanup();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });

  it('shows an error with a retry', async () => {
    vi.spyOn(apiClient, 'getSession').mockRejectedValue(new Error('Not found'));
    renderAnnotate(outlet, 'nope');
    await tick();
    expect(outlet.querySelector('.status-detail')!.textContent).toBe('Not found');
    expect(outlet.querySelector('.status button')).not.toBeNull();
  });

  it('switches the active tool', () => {
    vi.spyOn(apiClient, 'getSession').mockReturnValue(new Promise(() => {}));
    renderAnnotate(outlet, 's1');
    const pen = outlet.querySelector<HTMLButtonElement>('[aria-label="Pen"]')!;
    pen.click();
    expect(pen.getAttribute('aria-pressed')).toBe('true');
    expect(outlet.querySelector('[aria-label="Read"]')!.getAttribute('aria-pressed')).toBe('false');
  });
});
