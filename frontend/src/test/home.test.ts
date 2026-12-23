import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHome } from '../pages/home';
import { apiClient } from '../services/api';

let outlet: HTMLElement;
const navigate = vi.fn();

const submit = (value: string) => {
  outlet.querySelector<HTMLInputElement>('#url')!.value = value;
  outlet.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
};
const tick = () => new Promise((r) => setTimeout(r));

beforeEach(() => {
  outlet = document.createElement('div');
  renderHome(outlet, navigate);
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

  it('fills the input from an example button', () => {
    outlet.querySelector<HTMLButtonElement>('.examples button')!.click();
    expect(outlet.querySelector<HTMLInputElement>('#url')!.value).toBe('https://example.com');
  });
});
