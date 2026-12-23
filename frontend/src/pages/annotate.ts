import { apiClient } from '../services/api';
import { h, icon } from '../lib/dom';
import { icons, type IconName } from '../lib/icons';

type Tool = 'read' | 'select' | 'highlight' | 'pen' | 'rect' | 'arrow' | 'erase';

const TOOLS: [tool: Tool, label: string][] = [
  ['read', 'Read'],
  ['select', 'Select'],
  ['highlight', 'Highlight'],
  ['pen', 'Pen'],
  ['rect', 'Box'],
  ['arrow', 'Arrow'],
  ['erase', 'Erase'],
];

const LOADING_MESSAGES = ['Restoring your page...', 'Just a moment...'];

function iconButton(name: IconName, label: string, cls = 'tool') {
  const b = h('button', { type: 'button', class: cls, title: label, 'aria-label': label });
  b.append(icon(icons[name]));
  return b;
}

function buildToolbar(onTool: (tool: Tool) => void) {
  const toolButtons = new Map<Tool, HTMLButtonElement>();
  const group = h('div', { class: 'tool-group', role: 'toolbar', 'aria-label': 'Annotation tools' });
  for (const [tool, label] of TOOLS) {
    const b = iconButton(tool, label);
    b.addEventListener('click', () => onTool(tool));
    toolButtons.set(tool, b);
    group.append(b);
  }
  const history = h(
    'div',
    { class: 'tool-group', role: 'group', 'aria-label': 'History' },
    iconButton('undo', 'Undo'),
    iconButton('redo', 'Redo'),
  );
  history.querySelectorAll('button').forEach((b) => (b.disabled = true));
  const toolbar = h('div', { class: 'toolbar' }, group, h('span', { class: 'divider' }), history);
  return { toolbar, toolButtons };
}

export function renderAnnotate(outlet: HTMLElement, sessionId: string): () => void {
  const controller = new AbortController();
  let blobUrl: string | undefined;

  const home = h('a', { href: '/', 'data-link': true, class: 'icon-link', title: 'Home', 'aria-label': 'Home' });
  home.append(icon(icons.home));
  const source = h('a', { class: 'source', target: '_blank', rel: 'noopener noreferrer' }, 'Loading…');
  const save = h('button', { type: 'button', class: 'primary compact', disabled: true });
  save.append(icon(icons.save), 'Save');

  const topbar = h(
    'header',
    { class: 'topbar' },
    home,
    h('span', { class: 'brand' }, 'Excaliannote'),
    source,
    save,
  );

  const setTool = (tool: Tool) => {
    page.dataset.tool = tool;
    for (const [t, b] of toolButtons) b.setAttribute('aria-pressed', String(t === tool));
  };
  const { toolbar, toolButtons } = buildToolbar((t) => setTool(t));

  const frame = h('iframe', { class: 'snapshot', title: 'Page snapshot' });
  const status = h('div', { class: 'status', role: 'status' });
  const stage = h('div', { class: 'stage' }, frame, status);
  const page = h('div', { class: 'annotate' }, topbar, stage, toolbar);
  outlet.append(page);
  setTool('read');

  const showLoading = () => {
    let i = 0;
    const text = h('p', {}, 'Capturing your snapshot...');
    status.replaceChildren(h('div', { class: 'spinner', 'aria-hidden': 'true' }), text);
    status.className = 'status';
    const timer = setInterval(() => (text.textContent = LOADING_MESSAGES[i++ % LOADING_MESSAGES.length]), 2500);
    controller.signal.addEventListener('abort', () => clearInterval(timer));
    return () => clearInterval(timer);
  };

  const showError = (message: string) => {
    const retry = h('button', { type: 'button', class: 'primary compact' }, 'Try again');
    retry.addEventListener('click', load);
    status.className = 'status error-state';
    status.replaceChildren(
      h('p', { class: 'status-title' }, 'We couldn’t open that page'),
      h('p', { class: 'status-detail' }, message),
      h('div', { class: 'status-actions' }, retry, h('a', { href: '/', 'data-link': true }, 'Back home')),
    );
  };

  async function load() {
    const stopLoading = showLoading();
    try {
      const session = await apiClient.getSession(sessionId, controller.signal);
      stopLoading();
      source.textContent = new URL(session.original_url).hostname;
      source.setAttribute('href', session.original_url);
      blobUrl = URL.createObjectURL(new Blob([session.html_snapshot], { type: 'text/html' }));
      frame.addEventListener('load', () => (status.className = 'status hidden'), { once: true });
      frame.src = blobUrl;
    } catch (err) {
      stopLoading();
      if (controller.signal.aborted) return;
      source.textContent = 'Unavailable';
      showError(err instanceof Error ? err.message : 'Something went wrong.');
    }
  }
  void load();

  return () => {
    controller.abort();
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  };
}
