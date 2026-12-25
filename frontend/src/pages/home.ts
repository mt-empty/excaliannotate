import { z } from 'zod';
import { h } from '../lib/dom';
import { apiClient } from '../services/api';
import { sketches } from './home-sketches';

const urlSchema = z.url('Please include a scheme, e.g. https://example.com');

const SUBMIT_LABEL = 'Put it on the canvas';

const EXAMPLES: [label: string, url: string][] = [
  ['a Wikipedia article', 'https://en.wikipedia.org/wiki/Desire_path'],
  ['Hacker News', 'https://news.ycombinator.com'],
  ['example.com', 'https://example.com'],
];

export function renderHome(outlet: HTMLElement, navigate: (path: string) => void): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const input = h('input', {
    type: 'text',
    id: 'url',
    inputmode: 'url',
    placeholder: 'https://',
  });
  const error = h('div', { class: 'error', role: 'alert', hidden: true });
  const submit = h('button', { type: 'submit', class: 'primary' }, SUBMIT_LABEL);

  const setError = (msg: string) => {
    error.textContent = msg;
    error.hidden = !msg;
  };
  const setLoading = (loading: boolean) => {
    input.disabled = loading;
    submit.disabled = loading;
    submit.textContent = loading ? 'Capturing your snapshot...' : SUBMIT_LABEL;
  };

  const examples = h(
    'div',
    { class: 'examples' },
    h('span', {}, 'Or try'),
    ...EXAMPLES.map(([label, url]) => {
      const b = h('button', { type: 'button' }, label);
      b.addEventListener('click', () => {
        input.value = url;
        input.focus();
      });
      return b;
    }),
  );

  const form = h(
    'form',
    {},
    h('label', { for: 'url' }, 'Page link'),
    h('div', { class: 'link-row' }, input, submit),
    error,
    examples,
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setError('');
    const raw = input.value.trim();
    if (!raw) return setError('Please enter a URL');
    const parsed = urlSchema.safeParse(raw);
    if (!parsed.success) return setError(parsed.error.issues[0].message);

    setLoading(true);
    try {
      const { session_id } = await apiClient.createSession(parsed.data, signal);
      if (!signal.aborted) navigate(`/annotate/${session_id}`);
    } catch (err) {
      if (signal.aborted) return;
      setError(err instanceof Error ? err.message : 'Failed to create session');
      setLoading(false);
    }
  });

  outlet.append(
    h(
      'div',
      { class: 'home' },
      h('header', { class: 'brand' }, 'Excaliannote'),
      sketches(),
      h(
        'div',
        { class: 'intro' },
        h('h1', {}, 'Draw on ', h('span', { class: 'marked' }, 'any web page')),
        h('p', { class: 'lede' }, 'Paste a link to a blog post. We save a copy for you to highlight and draw on.'),
        form,
      ),
      h(
        'footer',
        {},
        h('span', {}, 'Made for blogs and articles. Most other pages work too.'),
        h('span', {}, 'Your copy stays the same, even if the page changes.'),
      ),
    ),
  );

  // A capture that finishes after leaving must not pull the user back
  return () => controller.abort();
}
