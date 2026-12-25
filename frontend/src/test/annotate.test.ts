import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { History } from '../annotate/history';
import { renderAnnotate } from '../pages/annotate';
import { LEAVE_EVENT } from '../router';
import { apiClient } from '../services/api';

// Drawing needs a canvas, which jsdom lacks; annotation-layers.test.ts covers it
let history: History;
vi.mock('../annotate/drawing', () => ({
  STROKE_COLORS: { red: '#e53e3e' },
  Drawing: class {
    constructor(_: unknown, h: History) {
      history = h;
    }
    setTool() {}
    load() {
      return 0;
    }
    toAnnotations() {
      return [{ type: 'drawing', canvas: '{}' }];
    }
    cancel() {
      return false;
    }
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
    expect(outlet.querySelector('[aria-label="Select"]')!.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('number keys', () => {
  const press = (target: EventTarget, init: KeyboardEventInit) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
  const activeTool = () => outlet.querySelector('.tools [aria-pressed="true"]')!.getAttribute('aria-label');
  let cleanup: () => void;
  beforeEach(() => {
    document.body.replaceChildren(outlet);
    vi.spyOn(apiClient, 'getSession').mockReturnValue(new Promise(() => {}));
    cleanup = renderAnnotate(outlet, 's1');
  });
  afterEach(() => cleanup());

  it('pick a tool', () => {
    press(window, { key: '3' });
    expect(activeTool()).toBe('Pen');
    press(window, { key: '9' });
    expect(activeTool()).toBe('Pen');
  });

  it('do nothing while held down', () => {
    press(window, { key: '3' });
    press(window, { key: '4', repeat: true });
    expect(activeTool()).toBe('Pen');
  });

  it('are left to the browser and to fields', () => {
    const field = document.createElement('input');
    outlet.append(field);
    press(field, { key: '3' });
    press(window, { key: '3', ctrlKey: true });
    press(window, { key: '3', altKey: true });
    expect(activeTool()).toBe('Select');
  });
});

describe('saving', () => {
  const edit = () => history.push({ undo: () => {}, redo: () => {} });
  const saveButton = () => outlet.querySelector<HTMLButtonElement>('button.save')!;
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

  describe('selecting text', () => {
    let doc: Document;
    const wait = () => new Promise((r) => setTimeout(r, 10));
    const popup = () => outlet.querySelector<HTMLElement>('.selection-popup')!;
    const selected = () => doc.getSelection()!.toString();
    beforeEach(async () => {
      const frame = outlet.querySelector('iframe')!;
      doc = frame.contentDocument!;
      doc.body.innerHTML = '<p>One two three</p>';
      // jsdom has no layout
      const { Range } = frame.contentWindow as Window & typeof globalThis;
      Range.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 10, 10);
      doc
        .getSelection()!
        .setBaseAndExtent(doc.querySelector('p')!.firstChild!, 4, doc.querySelector('p')!.firstChild!, 7);
      doc.body.dispatchEvent(new MouseEvent('mouseup', { detail: 1, bubbles: true }));
      await wait();
    });

    it('offers colours without changing anything', () => {
      expect(popup().hidden).toBe(false);
      expect(selected()).toBe('two');
      expect(saveButton().disabled).toBe(true);
    });

    it('highlights in the colour that is clicked, undoably', () => {
      const save = vi.spyOn(apiClient, 'saveAnnotations').mockResolvedValue({ ok: true });
      popup().querySelector<HTMLButtonElement>('[aria-label="Highlight pink"]')!.click();
      expect(popup().hidden).toBe(true);
      pressSave(window);
      expect(save.mock.calls[0][1][0]).toMatchObject({ type: 'highlight', color: 'pink', text: 'two' });
      expect(outlet.querySelector<HTMLButtonElement>('[aria-label="Undo"]')!.disabled).toBe(false);
    });

    it('keeps the offer while an earlier save finishes', async () => {
      let finish!: (value: { ok: boolean }) => void;
      vi.spyOn(apiClient, 'saveAnnotations').mockReturnValue(new Promise((resolve) => (finish = resolve)));
      edit();
      pressSave(window);
      finish({ ok: true });
      await wait();
      expect(notice()).toBe('Saved');
      expect(popup().hidden).toBe(false);
    });

    it('offers colours for a selection made without a pointer', async () => {
      doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait();
      doc.getSelection()!.selectAllChildren(doc.querySelector('p')!);
      doc.dispatchEvent(new Event('selectionchange'));
      await new Promise((r) => setTimeout(r, 350));
      expect(popup().hidden).toBe(false);
    });

    it('offers colours after a long press, which cancels the pointer', async () => {
      const settle = () => new Promise((r) => setTimeout(r, 350));
      doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      doc.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      doc.getSelection()!.selectAllChildren(doc.querySelector('p')!);
      await settle();
      expect(popup().hidden).toBe(true);
      doc.body.dispatchEvent(new Event('pointercancel', { bubbles: true }));
      await settle();
      expect(popup().hidden).toBe(false);
    });

    it('is dismissed with Escape', () => {
      doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(popup().hidden).toBe(true);
      expect(selected()).toBe('');
      expect(saveButton().disabled).toBe(true);
    });

    it('is dismissed by clicking elsewhere', () => {
      popup().dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(popup().hidden).toBe(false);
      outlet.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(popup().hidden).toBe(true);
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
    const leave = () => outlet.dispatchEvent(new Event(LEAVE_EVENT, { cancelable: true }));
    expect(leave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    edit();
    expect(leave()).toBe(false);
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
  });
});
