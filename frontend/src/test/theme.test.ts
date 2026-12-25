import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseBackground, choosePattern, getTheme, startTheme, THEME_EVENT } from '../lib/theme';

let device: EventTarget & { matches: boolean };
const setDevice = (dark: boolean) => {
  device.matches = dark;
  device.dispatchEvent(new Event('change'));
};
const shown = () => document.documentElement.dataset.theme;

beforeEach(() => {
  localStorage.clear();
  device = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => device);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('background', () => {
  it('follows the device until one is chosen', () => {
    startTheme();
    expect(shown()).toBe('paper');
    setDevice(true);
    expect(shown()).toBe('dusk');

    chooseBackground('sage');
    setDevice(false);
    expect(shown()).toBe('sage');

    chooseBackground(null);
    expect(shown()).toBe('paper');
  });

  it('is remembered, along with the pattern', () => {
    startTheme();
    chooseBackground('sand');
    choosePattern('grid');
    startTheme();
    expect(getTheme()).toEqual({ choice: 'sand', background: 'sand', pattern: 'grid' });
    expect(document.documentElement.dataset.pattern).toBe('grid');
  });

  it('ignores a saved value it does not know', () => {
    localStorage.setItem('excaliannote-bg', 'toString');
    startTheme();
    expect(shown()).toBe('paper');
  });

  it('works when the browser blocks storage', () => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
    startTheme();
    chooseBackground('black');
    expect(shown()).toBe('black');
  });

  it('announces changes', () => {
    startTheme();
    const onChange = vi.fn();
    window.addEventListener(THEME_EVENT, onChange, { once: true });
    chooseBackground('dusk');
    expect(onChange).toHaveBeenCalledOnce();
  });
});
