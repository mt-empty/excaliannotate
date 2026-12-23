import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { renderAnnotate } from '../pages/annotate';
import { apiClient } from '../services/api';
import type { History } from '../annotate/history';

// Drawing needs a canvas, which jsdom lacks; annotation-layers.test.ts covers it
let history: History;
vi.mock('../annotate/drawing', () => ({
  STROKE_COLORS: { red: '#e53e3e' },
  Drawing: class {
    constructor(_: unknown, h: History) { history = h; }
    setTool() {}
    load() { return 0; }
    toAnnotations() { return [{ type: 'drawing', canvas: '{}' }]; }
    cancel() { return false; }
    destroy() {}
  },
}));

const tick = () => new Promise((r) => setTimeout(r));
let outlet: HTMLElement;

beforeEach(() => {
  outlet = document.createElement('div');
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('annotate page', () => {
  it('loads the snapshot into the iframe and revokes the blob on cleanup', async () => {
    vi.spyOn(apiClient, 'getSession').mockResolvedValue({
      session_id: 's1',
      original_url: 'https://example.com/post',
      html_snapshot: '<p>hi</p>',
      annotations: [],
      created_at: '',
    });
    const cleanup = renderAnnotate(outlet, 's1');
    await tick();
    expect(outlet.querySelector('.source')!.textContent).toBe('example.com');
    expect(outlet.querySelector('iframe')!.getAttribute('src')).toBe('blob:x');
    cleanup();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });

  it('shows an error with a retry', async () => {
    vi.spyOn(apiClient, 'getSession').mockRejectedValue(new Error('Not found'));
    renderAnnotate(outlet, 'nope');
    await tick();
    expect(outlet.querySelector('.status-detail')!.textContent).toBe('Not found');
    expect(outlet.querySelector('.status button')).not.toBeNull();
  });

  it('switches the active tool', () => {
    vi.spyOn(apiClient, 'getSession').mockReturnValue(new Promise(() => {}));
    renderAnnotate(outlet, 's1');
    const pen = outlet.querySelector<HTMLButtonElement>('[aria-label="Pen"]')!;
    pen.click();
    expect(pen.getAttribute('aria-pressed')).toBe('true');
    expect(outlet.querySelector('[aria-label="Read"]')!.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('saving', () => {
  const edit = () => history.push({ undo: () => {}, redo: () => {} });
  const saveButton = () => outlet.querySelector<HTMLButtonElement>('.topbar button')!;
  const notice = () => outlet.querySelector('.notice')!.textContent;
  const pressSave = (target: EventTarget) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true }));
  let cleanup: () => void;

  beforeEach(async () => {
    document.body.replaceChildren(outlet); // an iframe only has a document once attached
    URL.createObjectURL = vi.fn(() => 'about:blank'); // jsdom can't load blobs into frames
    vi.spyOn(apiClient, 'getSession').mockResolvedValue({
      session_id: 's1',
      original_url: 'https://example.com/post',
      html_snapshot: '<p>hi</p>',
      annotations: [],
      created_at: '',
    });
    cleanup = renderAnnotate(outlet, 's1');
    await tick();
    outlet.querySelector('iframe')!.dispatchEvent(new Event('load'));
  });
  afterEach(() => cleanup());

  it('is available only with unsaved changes', async () => {
    const save = vi.spyOn(apiClient, 'saveAnnotations').mockResolvedValue({ ok: true });
    pressSave(window);
    expect(save).not.toHaveBeenCalled();
    expect(saveButton().disabled).toBe(true);

    edit();
    expect(saveButton().disabled).toBe(false);
    saveButton().click();
    expect(save).toHaveBeenCalledWith('s1', [{ type: 'drawing', canvas: '{}' }]);
    await tick();
    expect(notice()).toBe('Saved');
    expect(saveButton().disabled).toBe(true);
  });

  describe('highlighting by clicking', () => {
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    let doc: Document;
    const press = (type: string, detail: number) =>
      doc.body.dispatchEvent(new MouseEvent(type, { detail, bubbles: true }));
    const select = (from: number, to: number) => {
      const text = doc.querySelector('p')!.firstChild!;
      doc.getSelection()!.setBaseAndExtent(text, from, text, to);
    };
    const highlighted = () => {
      const save = vi.spyOn(apiClient, 'saveAnnotations').mockResolvedValue({ ok: true });
      saveButton().click();
      return (save.mock.calls[0]?.[1] ?? []).flatMap((a) => (a.type === 'highlight' ? [a.text] : []));
    };
    beforeEach(() => {
      doc = outlet.querySelector('iframe')!.contentDocument!;
      doc.body.innerHTML = '<p>One two three</p>';
      outlet.querySelector<HTMLButtonElement>('[aria-label="Highlight"]')!.click();
      press('mousedown', 2);
      select(4, 7); // the double-clicked word
      press('mouseup', 2);
    });

    it('highlights a paragraph once on triple-click', async () => {
      await wait(20);
      press('mousedown', 3);
      select(0, 13);
      press('mouseup', 3);
      await wait(20);
      expect(highlighted()).toEqual(['One two three']);
    });

    it('highlights a word on double-click', async () => {
      await wait(550);
      expect(highlighted()).toEqual(['two']);
    });

    it('does not lose the word when something else happens first', () => {
      window.dispatchEvent(new Event('pointerdown'));
      expect(highlighted()).toEqual(['two']);
    });
  });

  it('responds to Ctrl+S inside the snapshot', () => {
    const save = vi.spyOn(apiClient, 'saveAnnotations').mockResolvedValue({ ok: true });
    edit();
    pressSave(outlet.querySelector('iframe')!.contentDocument!);
    expect(save).toHaveBeenCalledOnce();
  });

  it('keeps the changes and says why when saving fails', async () => {
    vi.spyOn(apiClient, 'saveAnnotations').mockRejectedValue(new Error('Can’t reach the server'));
    edit();
    saveButton().click();
    await tick();
    expect(notice()).toBe('Couldn’t save: Can’t reach the server');
    expect(saveButton().disabled).toBe(false);
  });

  it('asks before leaving with unsaved changes only', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const leave = () => {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true });
      // Stop jsdom from attempting the navigation, after our own listener has run
      let prevented = false;
      outlet.addEventListener('click', (e) => { prevented = e.defaultPrevented; e.preventDefault(); }, { once: true });
      outlet.querySelector('[aria-label="Home"]')!.dispatchEvent(event);
      return !prevented;
    };
    expect(leave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    edit();
    expect(leave()).toBe(false);
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
  });
});
