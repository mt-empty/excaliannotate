import { h } from '../lib/dom';
import {
  BACKGROUNDS,
  type Background,
  chooseBackground,
  choosePattern,
  getTheme,
  PATTERNS,
  type Pattern,
  THEME_EVENT,
} from '../lib/theme';

/** Lets the user choose what the page lies on. */
export function buildBackgroundPicker(signal: AbortSignal): HTMLElement {
  const choice = (label: string, preview: Record<string, string>, onPick: () => void) => {
    const button = h(
      'button',
      { type: 'button', class: 'choice', title: label, 'aria-label': label },
      h('span', { class: 'preview', ...preview }),
    );
    button.addEventListener('click', onPick);
    return button;
  };

  const auto = choice('Match my device', { class: 'preview match-device' }, () => chooseBackground(null));
  const backgrounds = Object.entries(BACKGROUNDS).map(([id, label]) => ({
    id,
    button: choice(label, { 'data-theme': id }, () => chooseBackground(id as Background)),
  }));
  const patterns = Object.entries(PATTERNS).map(([id, label]) => ({
    id,
    button: choice(label, { 'data-pattern': id }, () => choosePattern(id as Pattern)),
  }));
  const name = h('p', { class: 'hint', 'aria-live': 'polite' });

  const update = () => {
    const theme = getTheme();
    auto.setAttribute('aria-pressed', String(theme.choice === null));
    for (const { id, button } of backgrounds) button.setAttribute('aria-pressed', String(id === theme.choice));
    for (const { id, button } of patterns) button.setAttribute('aria-pressed', String(id === theme.pattern));
    name.textContent = (theme.choice ? '' : 'Auto: ') + BACKGROUNDS[theme.background];
  };
  window.addEventListener(THEME_EVENT, update, { signal });
  update();

  return h(
    'section',
    { class: 'backgrounds' },
    h('h2', {}, 'Background'),
    h(
      'div',
      { class: 'choices', role: 'group', 'aria-label': 'Background' },
      auto,
      ...backgrounds.map((b) => b.button),
    ),
    name,
    h('div', { class: 'choices', role: 'group', 'aria-label': 'Pattern' }, ...patterns.map((p) => p.button)),
  );
}
