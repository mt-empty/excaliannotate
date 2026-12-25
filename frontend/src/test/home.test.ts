import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHome } from '../pages/home';
import { apiClient } from '../services/api';

let outlet: HTMLElement;
let cleanup: () => void;
const navigate = vi.fn();

const submit = (value: string) => {
  outlet.querySelector<HTMLInputElement>('#url')!.value = value;
  outlet.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
};
const tick = () => new Promise((r) => setTimeout(r));

beforeEach(() => {
  outlet = document.createElement('div');
  cleanup = renderHome(outlet, navigate);
});
afterEach(() => {
  vi.restoreAllMocks();
  navigate.mockReset();
});

describe('home page', () => {
  it('shows an error for empty input', async () => {
    submit('  ');
    await tick();
    expect(outlet.querySelector('.error')!.textContent).toBe('Please enter a URL');
  });

  it('rejects a URL without a scheme', async () => {
    const spy = vi.spyOn(apiClient, 'createSession');
    submit('example.com');
    await tick();
    expect(outlet.querySelector('.error')!.textContent).toContain('scheme');
    expect(spy).not.toHaveBeenCalled();
  });

  it('creates a session and navigates', async () => {
    vi.spyOn(apiClient, 'createSession').mockResolvedValue({ session_id: 's1' });
    submit('https://example.com');
    await tick();
    expect(navigate).toHaveBeenCalledWith('/annotate/s1');
  });

  it('shows API errors and re-enables the form', async () => {
    vi.spyOn(apiClient, 'createSession').mockRejectedValue(new Error('boom'));
    submit('https://example.com');
    await tick();
    expect(outlet.querySelector('.error')!.textContent).toBe('boom');
    expect(outlet.querySelector<HTMLButtonElement>('button.primary')!.disabled).toBe(false);
  });

  it('does not pull the user back when a capture finishes after leaving', async () => {
    let finish!: (session: { session_id: string }) => void;
    const spy = vi.spyOn(apiClient, 'createSession').mockReturnValue(new Promise((resolve) => (finish = resolve)));
    submit('https://example.com');
    cleanup();
    expect(spy.mock.calls[0][1]!.aborted).toBe(true);
    finish({ session_id: 's1' });
    await tick();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('fills the input from an example button', () => {
    outlet.querySelector<HTMLButtonElement>('.examples button')!.click();
    expect(outlet.querySelector<HTMLInputElement>('#url')!.value).toBe('https://en.wikipedia.org/wiki/Desire_path');
  });
});
