import { buildBackgroundPicker } from '../annotate/background-picker';
import { type CanvasTool, Drawing, STROKE_COLORS } from '../annotate/drawing';
import { HIGHLIGHT_COLORS, type HighlightColor, Highlights } from '../annotate/highlights';
import { History } from '../annotate/history';
import { SelectionPopup } from '../annotate/selection-popup';
import { prepareSnapshot, setSnapshotTool, stripCsp } from '../annotate/snapshot';
import { h, icon } from '../lib/dom';
import { type IconName, icons } from '../lib/icons';
import { LEAVE_EVENT } from '../router';
import { apiClient } from '../services/api';
import type { GetSessionResponse } from '../services/schemas';

type Tool = 'select' | 'highlight' | CanvasTool;

/** In toolbar order, which is also the number key that picks each one. */
const TOOLS: [tool: Tool, label: string, hint: string][] = [
  ['select', 'Select', 'Select text to see your options.'],
  ['highlight', 'Highlight', 'Select text to highlight it.'],
  ['pen', 'Pen', 'Draw anywhere on the page.'],
  ['rect', 'Box', 'Drag to draw a box.'],
  ['arrow', 'Arrow', 'Drag towards what you mean.'],
  ['erase', 'Erase', 'Drag over marks to remove them.'],
];

/** How wide the snapshot is shown, in pixels, when the window has room for it. */
const PAGE_WIDTH = 1024;

/** How long to wait for a third click after a double-click. */
const MULTI_CLICK_MS = 500;

/** How long a selection made without a pointer must stay unchanged before it gets the popup. */
const SELECTION_SETTLE_MS = 300;

const LOADING_MESSAGES = ['Restoring your page...', 'Just a moment...'];

/** Key presses that belong to a field, such as a search box in the snapshot. */
function isTyping({ target }: KeyboardEvent): boolean {
  const el = target as HTMLElement | null;
  return !!el?.isContentEditable || !!el?.closest?.('input, textarea, select');
}

function iconButton(name: IconName, label: string, cls = 'tool') {
  const b = h('button', { type: 'button', class: cls, title: label, 'aria-label': label });
  b.append(icon(icons[name]));
  return b;
}

function buildSwatches(label: string, colors: Record<string, string>, onPick: (name: string) => void) {
  const group = h('div', { class: 'choices', role: 'group', 'aria-label': label });
  const buttons = Object.entries(colors).map(([name, color]) => {
    const b = h('button', { type: 'button', class: 'choice', title: name, 'aria-label': name });
    const preview = h('span', { class: 'preview swatch' });
    preview.style.setProperty('--swatch', color);
    b.append(preview);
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
  let tool: Tool = 'select';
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
  const home = h('a', { href: '/', 'data-link': true, class: 'tool', title: 'Home', 'aria-label': 'Home' });
  home.append(icon(icons.home));
  const source = h('a', { class: 'source', target: '_blank', rel: 'noopener noreferrer' }, 'Loading…');
  const toolButtons = new Map<Tool, HTMLButtonElement>();
  const tools = h('div', { class: 'tools chip', role: 'toolbar', 'aria-label': 'Annotation tools' });
  for (const [i, [name, label]] of TOOLS.entries()) {
    const key = String(i + 1);
    const b = iconButton(name, label);
    b.title = `${label} (${key})`;
    b.append(h('span', { class: 'key', 'aria-hidden': 'true' }, key));
    b.addEventListener('click', () => setTool(name));
    toolButtons.set(name, b);
    tools.append(b);
  }
  const save = h('button', { type: 'button', class: 'primary save', title: 'Save (Ctrl+S)', disabled: true }, 'Save');
  const notice = h('p', { class: 'notice', role: 'status' });
  const topbar = h('header', { class: 'topbar' }, h('div', { class: 'title chip' }, home, source), tools, save, notice);

  // --- Left margin ---
  const highlightSwatches = buildSwatches('Highlight colour', HIGHLIGHT_COLORS, (name) => {
    highlightColor = name as HighlightColor;
    if (!layers) return;
    layers.highlights.color = highlightColor;
    if (tool === 'select') layers.highlights.commitSelection();
  });
  const strokeSwatches = buildSwatches('Pen colour', STROKE_COLORS, (name) => {
    strokeColor = STROKE_COLORS[name as keyof typeof STROKE_COLORS];
    if (layers) layers.drawing.strokeColor = strokeColor;
  });
  const colorTitle = h('h2', {}, 'Colour');
  const hint = h('p', { class: 'hint' });
  const side = h(
    'aside',
    { class: 'side chip', 'aria-label': 'Colours and background' },
    h('section', {}, colorTitle, highlightSwatches, strokeSwatches, hint),
    buildBackgroundPicker(signal),
  );
  const undo = iconButton('undo', 'Undo');
  const redo = iconButton('redo', 'Redo');
  undo.addEventListener('click', () => history.undo());
  redo.addEventListener('click', () => history.redo());
  const historyButtons = h('div', { class: 'history chip', role: 'group', 'aria-label': 'History' }, undo, redo);

  // `allow-same-origin` without `allow-scripts`: we can reach into the
  // snapshot, but nothing inside it can run with this app's access.
  const frame = h('iframe', { class: 'snapshot', title: 'Page snapshot', sandbox: 'allow-same-origin' });
  const status = h('div', { class: 'status', role: 'status' });
  // The drawing canvas is placed relative to the sheet, so it stays on the page wherever the sheet is
  const sheet = h('div', { class: 'sheet' }, frame, status);
  const popup = new SelectionPopup(frame, side, notice, (color) => {
    popup.close();
    layers?.highlights.commitSelection(color);
  });
  const page = h(
    'div',
    { class: 'annotate' },
    topbar,
    h('div', { class: 'stage' }, sheet),
    side,
    historyButtons,
    popup.element,
  );
  page.style.setProperty('--page-width', `${PAGE_WIDTH}px`);
  outlet.append(page);

  const setNotice = (message: string, isError = false) => {
    notice.textContent = message;
    notice.title = message;
    notice.classList.toggle('is-error', isError);
    popup.place();
  };

  function refresh() {
    undo.disabled = !history.canUndo;
    redo.disabled = !history.canRedo;
    save.disabled = saving || !history.isDirty;
    save.textContent = saving ? 'Saving…' : 'Save';
  }

  function setTool(next: Tool) {
    tool = next;
    page.dataset.tool = tool;
    for (const [t, b] of toolButtons) b.setAttribute('aria-pressed', String(t === tool));
    const draws = tool === 'pen' || tool === 'rect' || tool === 'arrow';
    hint.textContent = TOOLS.find(([t]) => t === tool)![2];
    colorTitle.hidden = tool === 'erase';
    highlightSwatches.hidden = tool !== 'highlight' && tool !== 'select';
    strokeSwatches.hidden = !draws;
    popup.close();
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
  window.addEventListener(
    'pointerdown',
    (e) => {
      finishPendingHighlight();
      if (!e.composedPath().includes(popup.element)) popup.close();
    },
    { capture: true, signal },
  );
  window.addEventListener('resize', () => popup.place(), { signal });

  /** Selecting text highlights it with the Highlight tool, and offers to with the Select tool. */
  function followSelection(doc: Document) {
    const commitAfter = (ms: number) => {
      clearTimeout(pendingHighlight);
      pendingHighlight = setTimeout(commitHighlight, ms);
    };
    // Once the browser has updated the selection, which a click may have cleared
    const offerHighlight = ({ clientX: x, clientY: y }: MouseEvent) =>
      setTimeout(() => {
        if (tool === 'select' && !signal.aborted) popup.open({ x, y });
      });
    doc.addEventListener('mousedown', (e) => {
      if (e.button === 0) popup.close();
      // A third click grows the word into its paragraph; anything else is a new selection
      if (e.detail === 3) {
        clearTimeout(pendingHighlight);
        pendingHighlight = undefined;
      } else finishPendingHighlight();
    });
    doc.addEventListener('mouseup', (e) => {
      if (e.button !== 0) return;
      if (tool === 'select') offerHighlight(e);
      else if (e.detail <= 3) commitAfter(e.detail === 2 ? MULTI_CLICK_MS : 0);
    });
    doc.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse') return;
      if (tool === 'select') offerHighlight(e);
      else commitAfter(0);
    });
    // Selecting by keyboard or with a long press ends without a pointer being released
    let isPointerDown = false;
    let settled: ReturnType<typeof setTimeout> | undefined;
    const offerOnceSettled = () => {
      clearTimeout(settled);
      settled = setTimeout(() => {
        if (tool === 'select' && !isPointerDown && !popup.isOpen && !signal.aborted) popup.open();
      }, SELECTION_SETTLE_MS);
    };
    doc.addEventListener('pointerdown', () => (isPointerDown = true), true);
    doc.addEventListener('pointerup', () => (isPointerDown = false), true);
    doc.addEventListener('pointercancel', () => {
      isPointerDown = false;
      offerOnceSettled();
    });
    doc.addEventListener('selectionchange', () => {
      if (doc.getSelection()?.isCollapsed) popup.close();
      else offerOnceSettled();
    });
    // Capturing, since scrolling a panel doesn't bubble
    doc.addEventListener('scroll', () => popup.place(), true);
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
      if (popup.isOpen) {
        popup.close();
        layers?.doc.getSelection()?.removeAllRanges();
        e.preventDefault();
      } else if (layers?.drawing.cancel()) e.preventDefault();
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !isTyping(e)) {
      const picked = TOOLS[Number(e.key) - 1];
      // Setting a tool abandons the drag in progress, which holding its key down must not do
      if (picked && !e.repeat && picked[0] !== tool) setTool(picked[0]);
    }
    if ((!e.ctrlKey && !e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 's') {
      e.preventDefault();
      void saveAnnotations();
    } else if (key === 'z' || (key === 'y' && !e.shiftKey)) {
      e.preventDefault();
      popup.close();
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
    const retry = h('button', { type: 'button', class: 'primary' }, 'Try again');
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

    prepareSnapshot(doc, session.original_url, () => tool === 'select');
    const highlights = new Highlights(win, history);
    const drawing = new Drawing(frame, history, (x, y) => highlights.eraseAt(x, y));
    highlights.color = highlightColor;
    drawing.strokeColor = strokeColor;
    layers = { doc, highlights, drawing };

    doc.addEventListener('keydown', onKeyDown);
    followSelection(doc);
    source.textContent = doc.title.trim() || source.textContent;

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
      source.title = session.original_url;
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
  setTool('select');
  void load();

  return () => {
    controller.abort();
    layers?.drawing.destroy();
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  };
}
