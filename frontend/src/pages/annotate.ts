import { type CanvasTool, Drawing, STROKE_COLORS } from '../annotate/drawing';
import { HIGHLIGHT_COLORS, type HighlightColor, Highlights } from '../annotate/highlights';
import { History } from '../annotate/history';
import { prepareSnapshot, setSnapshotTool, stripCsp } from '../annotate/snapshot';
import { h, icon } from '../lib/dom';
import { type IconName, icons } from '../lib/icons';
import { LEAVE_EVENT } from '../router';
import { apiClient } from '../services/api';
import type { GetSessionResponse } from '../services/schemas';

type Tool = 'read' | 'highlight' | CanvasTool;

const TOOLS: [tool: Tool, label: string][] = [
  ['read', 'Read'],
  ['highlight', 'Highlight'],
  ['pen', 'Pen'],
  ['rect', 'Box'],
  ['arrow', 'Arrow'],
  ['erase', 'Erase'],
];

/** How long to wait for a third click after a double-click. */
const MULTI_CLICK_MS = 500;

const LOADING_MESSAGES = ['Restoring your page...', 'Just a moment...'];

function iconButton(name: IconName, label: string, cls = 'tool') {
  const b = h('button', { type: 'button', class: cls, title: label, 'aria-label': label });
  b.append(icon(icons[name]));
  return b;
}

function buildSwatches(label: string, colors: Record<string, string>, onPick: (name: string) => void) {
  const group = h('div', { class: 'tool-group', role: 'group', 'aria-label': label });
  const buttons = Object.entries(colors).map(([name, color]) => {
    const b = h('button', { type: 'button', class: 'swatch', title: name, 'aria-label': name });
    b.style.setProperty('--swatch', color);
    b.addEventListener('click', () => pick(name));
    return b;
  });
  const pick = (name: string) => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.title === name));
    onPick(name);
  };
  group.append(...buttons);
  pick(Object.keys(colors)[0]);
  return group;
}

export function renderAnnotate(outlet: HTMLElement, sessionId: string): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let blobUrl: string | undefined;
  let tool: Tool = 'read';
  let highlightColor: HighlightColor = 'yellow';
  let strokeColor: string = STROKE_COLORS.red;
  let saving = false;
  /** The annotation layers, once the snapshot is ready to be annotated. */
  let layers: { doc: Document; highlights: Highlights; drawing: Drawing } | undefined;

  /** Set while a double-clicked word waits to see if a third click follows. */
  let pendingHighlight: ReturnType<typeof setTimeout> | undefined;

  const history = new History(() => {
    setNotice(''); // whatever it said was about an earlier state
    refresh();
  });

  // --- Top bar ---
  const home = h('a', { href: '/', 'data-link': true, class: 'icon-link', title: 'Home', 'aria-label': 'Home' });
  home.append(icon(icons.home));
  const source = h('a', { class: 'source', target: '_blank', rel: 'noopener noreferrer' }, 'Loading…');
  const notice = h('span', { class: 'notice', role: 'status' });
  const saveLabel = h('span', {}, 'Save');
  const save = h('button', { type: 'button', class: 'primary compact', title: 'Save (Ctrl+S)', disabled: true });
  save.append(icon(icons.save), saveLabel);
  const topbar = h(
    'header',
    { class: 'topbar' },
    home,
    h('span', { class: 'brand' }, 'Excaliannote'),
    source,
    notice,
    save,
  );

  // --- Toolbar ---
  const toolButtons = new Map<Tool, HTMLButtonElement>();
  const tools = h('div', { class: 'tool-group', role: 'toolbar', 'aria-label': 'Annotation tools' });
  for (const [name, label] of TOOLS) {
    const b = iconButton(name, label);
    b.addEventListener('click', () => setTool(name));
    toolButtons.set(name, b);
    tools.append(b);
  }
  const highlightSwatches = buildSwatches('Highlight colour', HIGHLIGHT_COLORS, (name) => {
    highlightColor = name as HighlightColor;
    if (layers) layers.highlights.color = highlightColor;
  });
  const strokeSwatches = buildSwatches('Pen colour', STROKE_COLORS, (name) => {
    strokeColor = STROKE_COLORS[name as keyof typeof STROKE_COLORS];
    if (layers) layers.drawing.strokeColor = strokeColor;
  });
  const undo = iconButton('undo', 'Undo');
  const redo = iconButton('redo', 'Redo');
  undo.addEventListener('click', () => history.undo());
  redo.addEventListener('click', () => history.redo());
  const toolbar = h(
    'div',
    { class: 'toolbar' },
    tools,
    highlightSwatches,
    strokeSwatches,
    h('span', { class: 'divider' }),
    h('div', { class: 'tool-group', role: 'group', 'aria-label': 'History' }, undo, redo),
  );

  // `allow-same-origin` without `allow-scripts`: we can reach into the
  // snapshot, but nothing inside it can run with this app's access.
  const frame = h('iframe', { class: 'snapshot', title: 'Page snapshot', sandbox: 'allow-same-origin' });
  const status = h('div', { class: 'status', role: 'status' });
  const stage = h('div', { class: 'stage' }, frame, status);
  const page = h('div', { class: 'annotate' }, topbar, stage, toolbar);
  outlet.append(page);

  const setNotice = (message: string, isError = false) => {
    notice.textContent = message;
    notice.title = message;
    notice.classList.toggle('is-error', isError);
  };

  function refresh() {
    undo.disabled = !history.canUndo;
    redo.disabled = !history.canRedo;
    save.disabled = saving || !history.isDirty;
    saveLabel.textContent = saving ? 'Saving…' : 'Save';
  }

  function setTool(next: Tool) {
    tool = next;
    page.dataset.tool = tool;
    for (const [t, b] of toolButtons) b.setAttribute('aria-pressed', String(t === tool));
    const draws = tool === 'pen' || tool === 'rect' || tool === 'arrow';
    highlightSwatches.hidden = tool !== 'highlight';
    strokeSwatches.hidden = !draws;
    if (!layers) return;
    setSnapshotTool(layers.doc, tool);
    layers.drawing.setTool(draws || tool === 'erase' ? (tool as CanvasTool) : null);
    if (tool === 'highlight') layers.highlights.commitSelection();
  }

  function commitHighlight() {
    clearTimeout(pendingHighlight);
    pendingHighlight = undefined;
    if (tool === 'highlight' && !signal.aborted) layers?.highlights.commitSelection();
  }

  function finishPendingHighlight() {
    if (pendingHighlight !== undefined) commitHighlight();
  }
  window.addEventListener('pointerdown', finishPendingHighlight, { capture: true, signal });

  function highlightOnRelease(doc: Document) {
    const commitAfter = (ms: number) => {
      clearTimeout(pendingHighlight);
      pendingHighlight = setTimeout(commitHighlight, ms);
    };
    doc.addEventListener('mousedown', (e) => {
      // A third click grows the word into its paragraph; anything else is a new selection
      if (e.detail === 3) {
        clearTimeout(pendingHighlight);
        pendingHighlight = undefined;
      } else finishPendingHighlight();
    });
    doc.addEventListener('mouseup', (e) => {
      if (e.button === 0 && e.detail <= 3) commitAfter(e.detail === 2 ? MULTI_CLICK_MS : 0);
    });
    doc.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'mouse') commitAfter(0);
    });
  }

  async function saveAnnotations() {
    if (!layers || saving || !history.isDirty) return;
    const annotations = [...layers.highlights.toAnnotations(), ...layers.drawing.toAnnotations()];
    const position = history.startSaving();
    saving = true;
    setNotice('');
    refresh();
    try {
      await apiClient.saveAnnotations(sessionId, annotations);
      history.markSaved(position);
      setNotice('Saved');
    } catch (err) {
      setNotice(`Couldn’t save: ${err instanceof Error ? err.message : 'unknown error'}`, true);
    } finally {
      saving = false;
      refresh();
    }
  }
  save.addEventListener('click', saveAnnotations);

  // Listens on both documents, since key presses inside the snapshot stay there
  function onKeyDown(e: KeyboardEvent) {
    finishPendingHighlight();
    if (e.key === 'Escape') {
      if (layers?.drawing.cancel()) e.preventDefault();
      return;
    }
    if ((!e.ctrlKey && !e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 's') {
      e.preventDefault();
      void saveAnnotations();
    } else if (key === 'z' || (key === 'y' && !e.shiftKey)) {
      e.preventDefault();
      layers?.drawing.cancel();
      if (key === 'y' || e.shiftKey) history.redo();
      else history.undo();
    }
  }
  window.addEventListener('keydown', onKeyDown, { signal });

  window.addEventListener(
    'beforeunload',
    (e) => {
      finishPendingHighlight();
      if (history.isDirty) e.preventDefault();
    },
    { signal },
  );
  outlet.addEventListener(
    LEAVE_EVENT,
    (e) => {
      finishPendingHighlight();
      if (history.isDirty && !confirm('Leave without saving your changes?')) e.preventDefault();
    },
    { signal },
  );

  const showLoading = () => {
    let i = 0;
    const text = h('p', {}, 'Opening your snapshot...');
    status.replaceChildren(h('div', { class: 'spinner', 'aria-hidden': 'true' }), text);
    status.className = 'status';
    const timer = setInterval(() => (text.textContent = LOADING_MESSAGES[i++ % LOADING_MESSAGES.length]), 2500);
    signal.addEventListener('abort', () => clearInterval(timer));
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

  function startAnnotating(session: GetSessionResponse) {
    const doc = frame.contentDocument;
    const win = frame.contentWindow as (Window & typeof globalThis) | null;
    if (!doc || !win) return showError('The snapshot could not be displayed.');

    prepareSnapshot(doc, session.original_url, () => tool === 'read');
    const highlights = new Highlights(win, history);
    const drawing = new Drawing(frame, history, (x, y) => highlights.eraseAt(x, y));
    highlights.color = highlightColor;
    drawing.strokeColor = strokeColor;
    layers = { doc, highlights, drawing };

    doc.addEventListener('keydown', onKeyDown);
    highlightOnRelease(doc);

    const missing = highlights.load(session.annotations.filter((a) => a.type === 'highlight'));
    const unreadable = drawing.load(session.annotations.filter((a) => a.type === 'drawing'));
    const problems = [
      !highlights.isSupported && 'This browser can’t show highlights.',
      missing > 0 &&
        `${missing} highlight${missing === 1 ? '' : 's'} couldn’t be found on this page, but will be kept.`,
      unreadable > 0 && 'A saved drawing couldn’t be read, but will be kept.',
    ].filter((p) => p !== false);
    setNotice(problems.join(' '), problems.length > 0);

    setTool(tool);
    status.className = 'status hidden';
  }

  async function load() {
    const stopLoading = showLoading();
    try {
      const session = await apiClient.getSession(sessionId, signal);
      stopLoading();
      source.textContent = new URL(session.original_url).hostname;
      source.setAttribute('href', session.original_url);
      blobUrl = URL.createObjectURL(new Blob([stripCsp(session.html_snapshot)], { type: 'text/html' }));
      frame.addEventListener('load', () => startAnnotating(session), { once: true, signal });
      frame.src = blobUrl;
    } catch (err) {
      stopLoading();
      if (signal.aborted) return;
      source.textContent = 'Unavailable';
      showError(err instanceof Error ? err.message : 'Something went wrong.');
    }
  }

  refresh();
  setTool('read');
  void load();

  return () => {
    controller.abort();
    layers?.drawing.destroy();
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  };
}
