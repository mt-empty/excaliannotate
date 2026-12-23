import { z } from 'zod';
import { apiClient } from '../services/api';
import { h } from '../lib/dom';

const urlSchema = z.url('Please include a scheme, e.g. https://example.com');

const EXAMPLES: [label: string, url: string][] = [
  ['example.com', 'https://example.com'],
  ['wikipedia.org', 'https://www.wikipedia.org'],
  ['github.com', 'https://www.github.com'],
  ['Hacker News', 'https://news.ycombinator.com'],
];

export function renderHome(
  outlet: HTMLElement,
  navigate: (path: string) => void,
): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const input = h('input', {
    type: 'text',
    id: 'url',
    placeholder: 'https://example.com',
  });
  const error = h('div', { class: 'error', role: 'alert', hidden: true });
  const submit = h('button', { type: 'submit', class: 'primary' }, 'Start annotating');

  const setError = (msg: string) => {
    error.textContent = msg;
    error.hidden = !msg;
  };
  const setLoading = (loading: boolean) => {
    input.disabled = loading;
    submit.disabled = loading;
    submit.textContent = loading ? 'Capturing your snapshot...' : 'Start annotating';
  };

  const form = h(
    'form',
    {},
    h('label', { for: 'url' }, 'Enter a URL'),
    input,
    h('p', { class: 'hint' }, 'Include https:// or http://'),
    error,
    submit,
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

  const examples = h(
    'div',
    { class: 'examples' },
    ...EXAMPLES.map(([label, url]) => {
      const b = h('button', { type: 'button' }, label);
      b.addEventListener('click', () => {
        input.value = url;
        input.focus();
      });
      return b;
    }),
  );

  outlet.append(
    h(
      'div',
      { class: 'home' },
      h(
        'h1',
        {},
        'Sketch your ideas ',
        h('span', { class: 'scribble' }, 'on the web'),
      ),
      h(
        'p',
        { class: 'lede' },
        'Annotate web pages with highlights and hand-drawn shapes. Capture snapshots and share your insights.',
      ),
      h('div', { class: 'card' }, form, h('p', { class: 'hint' }, 'Try these examples:'), examples),
      h(
        'p',
        { class: 'footnote' },
        'Powered by SingleFile • Creates self-contained, offline-readable HTML snapshots',
      ),
    ),
  );

  // A capture that finishes after leaving must not pull the user back
  return () => controller.abort();
}
