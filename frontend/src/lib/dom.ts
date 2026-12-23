type Child = Node | string | null | false | undefined;

/** Tiny hyperscript helper: `h('div', { class: 'x' }, child, 'text')`. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === true) el.setAttribute(name, '');
    else if (value !== false) el.setAttribute(name, value);
  }
  for (const child of children) {
    if (child) el.append(child);
  }
  return el;
}

/** Wrap a trusted static SVG string (from `icons`) in a span. */
export function icon(markup: string): HTMLSpanElement {
  const span = h('span', { class: 'icon' });
  span.innerHTML = markup;
  return span;
}
