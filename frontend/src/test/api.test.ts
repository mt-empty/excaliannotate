import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ApiClient } from '../services/api';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function mockFetch(body: unknown, status = 200) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

// Use a base URL of '' so request paths are easy to assert
let client: ApiClient;
beforeEach(() => {
  client = new ApiClient('');
});
afterEach(() => {
  vi.restoreAllMocks();
});

// ─── createSession ────────────────────────────────────────────────────────────

describe('ApiClient.createSession', () => {
  it('returns typed data for a valid response', async () => {
    mockFetch({ session_id: 'abc-1' });
    const result = await client.createSession('https://example.com');
    expect(result.session_id).toBe('abc-1');
  });

  it('sends a POST to /api/sessions/from-url with the url in the body', async () => {
    const spy = mockFetch({ session_id: 'abc-2' });
    await client.createSession('https://example.com');
    expect(spy).toHaveBeenCalledOnce();
    const [url, init] = spy.mock.calls[0];
    expect(url).toBe('/api/sessions/from-url');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({ url: 'https://example.com' });
  });

  it('throws with the backend error message on HTTP 4xx', async () => {
    mockFetch({ error: 'Invalid URL provided' }, 422);
    await expect(client.createSession('not-a-url')).rejects.toThrow('Invalid URL provided');
  });

  it('rejects with a Zod error when session_id is missing', async () => {
    mockFetch({ wrong_field: 'oops' });
    await expect(client.createSession('https://example.com')).rejects.toThrow();
  });
});

describe('ApiClient failures', () => {
  it('explains a network failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(client.saveAnnotations('s', [])).rejects.toThrow('Can’t reach the server');
  });

  it('allows a capture longer than other requests', async () => {
    vi.useFakeTimers();
    try {
      const signals: AbortSignal[] = [];
      vi.spyOn(globalThis, 'fetch').mockImplementation((_, init) => {
        const signal = init!.signal!;
        signals.push(signal);
        return new Promise((_, reject) =>
          signal.addEventListener('abort', () => reject(signal.reason)),
        );
      });
      const capture = client.createSession('https://example.com').catch((e: Error) => e.message);
      const save = client.saveAnnotations('s', []).catch((e: Error) => e.message);
      await vi.advanceTimersByTimeAsync(31_000);
      expect(signals.map((s) => s.aborted)).toEqual([false, true]);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(await capture).toMatch(/too long/);
      expect(await save).toMatch(/too long/);
    } finally {
      vi.useRealTimers();
    }
  });
});

it('does not cut off a large response that is still downloading', async () => {
  vi.useFakeTimers();
  try {
    const session = {
      session_id: 's',
      original_url: 'https://example.com',
      html_snapshot: '',
      annotations: [],
      created_at: '',
    };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) => {
      const json = () =>
        new Promise((resolve, reject) => {
          init!.signal!.addEventListener('abort', () => reject(new Error('aborted')));
          setTimeout(() => resolve(session), 120_000);
        });
      return { ok: true, json } as Response;
    });
    const opened = client.getSession('s');
    await vi.advanceTimersByTimeAsync(120_000);
    expect((await opened).session_id).toBe('s');
  } finally {
    vi.useRealTimers();
  }
});

// ─── getSession ───────────────────────────────────────────────────────────────

describe('ApiClient.getSession', () => {
  const validSession = {
    session_id: 'sess-1',
    original_url: 'https://example.com',
    html_snapshot: '<html></html>',
    annotations: [],
    created_at: '2026-01-01T00:00:00Z',
  };

  it('returns typed data for a valid response', async () => {
    mockFetch(validSession);
    const result = await client.getSession('sess-1');
    expect(result.session_id).toBe('sess-1');
    expect(result.annotations).toEqual([]);
  });

  it('sends a GET to /api/sessions/:id', async () => {
    const spy = mockFetch(validSession);
    await client.getSession('sess-1');
    const [url, init] = spy.mock.calls[0];
    expect(url).toBe('/api/sessions/sess-1');
    expect(init?.method).toBeUndefined(); // default GET
  });

  it('throws when the response is missing original_url', async () => {
    const { original_url: omittedOriginalUrl, ...broken } = validSession;
    expect(omittedOriginalUrl).toBe(validSession.original_url);
    mockFetch(broken);
    await expect(client.getSession('sess-1')).rejects.toThrow();
  });

  it('throws when annotations contains an invalid type', async () => {
    mockFetch({ ...validSession, annotations: [{ type: 'bogus' }] });
    await expect(client.getSession('sess-1')).rejects.toThrow();
  });
});

// ─── saveAnnotations ──────────────────────────────────────────────────────────

describe('ApiClient.saveAnnotations', () => {
  it('returns { ok: true } for a valid response without share_url', async () => {
    mockFetch({ ok: true });
    const result = await client.saveAnnotations('sess-1', []);
    expect(result.ok).toBe(true);
    expect(result.share_url).toBeUndefined();
  });

  it('returns share_url when backend provides it', async () => {
    mockFetch({ ok: true, share_url: 'https://share.example.com/abc' });
    const result = await client.saveAnnotations('sess-1', []);
    expect(result.share_url).toBe('https://share.example.com/abc');
  });

  it('throws when ok field is missing', async () => {
    mockFetch({ share_url: 'https://share.example.com/abc' });
    await expect(client.saveAnnotations('sess-1', [])).rejects.toThrow();
  });

  it('sends annotations in the POST body', async () => {
    const spy = mockFetch({ ok: true });
    const ann = { type: 'drawing' as const, canvas: '{}' };
    await client.saveAnnotations('sess-1', [ann]);
    const body = JSON.parse(spy.mock.calls[0][1]?.body as string);
    expect(body.annotations).toEqual([ann]);
  });
});
