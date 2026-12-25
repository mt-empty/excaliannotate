/** Desk backgrounds; their colours are in index.css. */
export const BACKGROUNDS = { paper: 'Paper', dusk: 'Dusk', sand: 'Sand', sage: 'Sage', black: 'Black' } as const;
export const PATTERNS = { dots: 'Dots', grid: 'Grid', plain: 'Plain' } as const;

export type Background = keyof typeof BACKGROUNDS;
export type Pattern = keyof typeof PATTERNS;

/** Sent to `window` when the background or pattern changes. */
export const THEME_EVENT = 'theme:change';

const BACKGROUND_KEY = 'excaliannote-bg';
const PATTERN_KEY = 'excaliannote-pattern';

/** Null while the background follows the device's light or dark setting. */
let choice: Background | null = null;
let pattern: Pattern = 'dots';
let prefersDark: MediaQueryList | undefined;

const isKeyOf = <T extends object>(options: T, value: string | null): value is Extract<keyof T, string> =>
  value !== null && Object.hasOwn(options, value);

// Storage throws when the browser blocks it; choices then last until the page is reloaded
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // see above
  }
}

export function getTheme(): { choice: Background | null; background: Background; pattern: Pattern } {
  return { choice, background: choice ?? (prefersDark?.matches ? 'dusk' : 'paper'), pattern };
}

function apply() {
  const { dataset } = document.documentElement;
  dataset.theme = getTheme().background;
  dataset.pattern = pattern;
  window.dispatchEvent(new Event(THEME_EVENT));
}

function load() {
  const savedBackground = read(BACKGROUND_KEY);
  const savedPattern = read(PATTERN_KEY);
  choice = isKeyOf(BACKGROUNDS, savedBackground) ? savedBackground : null;
  pattern = isKeyOf(PATTERNS, savedPattern) ? savedPattern : 'dots';
  apply();
}

/** Apply the saved background, and keep up with the device and with other tabs. */
export function startTheme() {
  prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)');
  prefersDark?.addEventListener('change', apply);
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === BACKGROUND_KEY || e.key === PATTERN_KEY) load();
  });
  load();
}

/** Choose a background, or `null` to follow the device. */
export function chooseBackground(next: Background | null) {
  choice = next;
  write(BACKGROUND_KEY, next);
  apply();
}

export function choosePattern(next: Pattern) {
  pattern = next;
  write(PATTERN_KEY, next);
  apply();
}
