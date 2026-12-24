import * as fc from 'fast-check';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { History } from '../annotate/history';
import { renderAnnotate } from '../pages/annotate';
import { LEAVE_EVENT } from '../router';
import { apiClient } from '../services/api';

/** What the user sees on the page. Every edit is a new shape, so equal lists mean equal states. */
let shapes: string[];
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
      return shapes.map((canvas) => ({ type: 'drawing', canvas }));
    }
    cancel() {
      return false;
    }
    destroy() {}
  },
}));

/** Lets pending promises finish. Timers would take most of the test's time. */
const tick = () =>
  new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'about:blank'); // jsdom can't load blobs into frames
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(apiClient, 'getSession').mockResolvedValue({
    session_id: 's1',
    original_url: 'https://example.com/post',
    html_snapshot: '<p>hi</p>',
    annotations: [],
    created_at: '',
  });
});
afterEach(() => vi.restoreAllMocks());

const STEPS = ['edit', 'undo', 'redo', 'save', 'request arrives', 'save succeeds', 'save fails'] as const;

async function check(steps: (typeof STEPS)[number][]) {
  shapes = [];
  let edits = 0;
  let stored: string[] = [];
  /** Whether the app has been told what the server has. */
  let isStoredKnown = true;
  let request: { sent: string[]; hasArrived: boolean; succeed: () => void; fail: () => void } | undefined;

  vi.spyOn(apiClient, 'saveAnnotations').mockImplementation((_, annotations) => {
    const sent = annotations.flatMap((a) => (a.type === 'drawing' ? [a.canvas] : []));
    return new Promise((resolve, reject) => {
      request = {
        sent,
        hasArrived: false,
        succeed: () => resolve({ ok: true }),
        fail: () => reject(new Error('Can’t reach the server')),
      };
    });
  });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);

  const outlet = document.createElement('div');
  document.body.replaceChildren(outlet); // an iframe only has a document once attached
  const cleanup = renderAnnotate(outlet, 's1');
  await tick();
  outlet.querySelector('iframe')!.dispatchEvent(new Event('load'));

  const button = (selector: string) => outlet.querySelector<HTMLButtonElement>(selector)!;
  const arrive = () => {
    if (!request || request.hasArrived) return;
    request.hasArrived = true;
    stored = request.sent;
  };
  const actions: Record<(typeof STEPS)[number], () => void> = {
    edit: () => {
      const shape = `shape ${++edits}`;
      shapes.push(shape);
      history.push({ undo: () => void shapes.pop(), redo: () => void shapes.push(shape) });
    },
    undo: () => button('[aria-label="Undo"]').click(),
    redo: () => button('[aria-label="Redo"]').click(),
    save: () => button('.topbar button').click(),
    'request arrives': arrive,
    'save succeeds': () => {
      if (!request) return;
      arrive();
      request.succeed();
      request = undefined;
      isStoredKnown = true;
    },
    'save fails': () => {
      if (!request) return;
      request.fail();
      request = undefined;
      isStoredKnown = false;
    },
  };

  try {
    for (const step of steps) {
      actions[step]();
      await tick();

      confirm.mockClear();
      outlet.dispatchEvent(new Event(LEAVE_EVENT, { cancelable: true }));
      const asksBeforeLeaving = confirm.mock.calls.length > 0;

      if (!asksBeforeLeaving) {
        expect(request, 'a save is still on its way').toBeUndefined();
        expect(stored).toEqual(shapes);
      } else if (!request) {
        expect(button('.topbar button').disabled, 'unsaved changes can be saved').toBe(false);
        if (isStoredKnown) expect(stored, 'nothing to ask about').not.toEqual(shapes);
      }
    }
  } finally {
    cleanup();
  }
}

it('only calls the page saved when the server has what it shows', async () => {
  await fc.assert(fc.asyncProperty(fc.array(fc.constantFrom(...STEPS), { maxLength: 20 }), check), { numRuns: 200 });
});
