import { h, icon } from '../lib/dom';
import { icons } from '../lib/icons';

/** Hand-drawn decorations around the form, shown when the window has room for them. */
export function sketches(): HTMLElement {
  const root = h('div', { class: 'sketches', 'aria-hidden': 'true' });
  const toolbar = h('div', { class: 'sample-tools chip' });
  for (const name of ['highlight', 'pen', 'rect', 'arrow', 'erase'] as const) toolbar.append(icon(icons[name]));
  root.innerHTML = `
    <div class="sample-caption">
      <svg viewBox="0 0 70 60" width="70" height="60" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M64 48C40 52 16 40 10 12M3 22L10 11l10 8"/></svg>
      <span>these come along with the page</span>
    </div>
    <svg class="sample-page" viewBox="0 0 250 330" width="250" height="330" fill="none" stroke="#1e1e24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M22 18C80 14 150 20 206 15C210 90 203 190 208 292C140 298 80 290 20 295C24 200 17 110 22 18z" fill="#fff"/>
      <path d="M46 52C80 49 120 54 158 50" stroke-width="7"/>
      <path d="M44 88h136M44 136h134M44 218h132M44 238h98" stroke="#a4a9ba" stroke-width="4"/>
      <path d="M42 112h140" stroke="#ffe45c" stroke-width="18"/><path d="M44 112h136" stroke="#6a6e80" stroke-width="4"/>
      <path d="M44 160c40-3 90 2 130-1 2 12-1 24 0 36-44 2-88-2-130 1 2-12-1-24 0-36z" stroke="#2f8f5b"/>
      <path d="M30 244C28 210 160 204 164 232C166 256 50 262 32 242" stroke="#e03131" stroke-width="3"/>
    </svg>
    <div class="sample-note">
      <p>wait, is this true? check the source</p>
      <svg viewBox="0 0 150 90" width="150" height="90" fill="none" stroke="#e03131" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M140 8C130 60 70 80 14 62M30 48L12 61l19 12"/></svg>
    </div>`;
  root.prepend(toolbar);
  return root;
}
