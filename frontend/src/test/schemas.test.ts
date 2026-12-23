import { describe, it, expect } from 'vitest';
import {
  HighlightAnnotationSchema,
  DrawingAnnotationSchema,
  AnnotationSchema,
  GetSessionResponseSchema,
  CreateSessionResponseSchema,
  SaveAnnotationsResponseSchema,
} from '../services/schemas';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const validHighlight = {
  type: 'highlight' as const,
  id: 'abc-123',
  color: 'yellow',
  text: 'hello world',
  selector: {
    exact: 'hello world',
    prefix: 'Say ',
    suffix: '!',
    blockSelector: 'p',
  },
};

const validDrawing = {
  type: 'drawing' as const,
  canvas: '{"className":"Stage","children":[]}',
};

const validSession = {
  session_id: 'sess-1',
  original_url: 'https://example.com',
  html_snapshot: '<html></html>',
  annotations: [validHighlight, validDrawing],
  created_at: '2026-01-01T00:00:00Z',
};

// ─── HighlightAnnotationSchema ────────────────────────────────────────────────

describe('HighlightAnnotationSchema', () => {
  it('parses a valid highlight annotation', () => {
    expect(() => HighlightAnnotationSchema.parse(validHighlight)).not.toThrow();
  });

  it('rejects wrong type discriminant', () => {
    expect(() =>
      HighlightAnnotationSchema.parse({ ...validHighlight, type: 'drawing' }),
    ).toThrow();
  });

  it('rejects missing selector fields', () => {
    const { selector: omittedSelector, ...noSelector } = validHighlight;
    expect(omittedSelector).toEqual(validHighlight.selector);
    expect(() => HighlightAnnotationSchema.parse(noSelector)).toThrow();
  });

  it('rejects missing id', () => {
    const { id: omittedId, ...noId } = validHighlight;
    expect(omittedId).toBe(validHighlight.id);
    expect(() => HighlightAnnotationSchema.parse(noId)).toThrow();
  });
});

// ─── DrawingAnnotationSchema ──────────────────────────────────────────────────

describe('DrawingAnnotationSchema', () => {
  it('parses a valid drawing annotation', () => {
    expect(() => DrawingAnnotationSchema.parse(validDrawing)).not.toThrow();
  });

  it('rejects missing canvas', () => {
    expect(() => DrawingAnnotationSchema.parse({ type: 'drawing' })).toThrow();
  });
});

// ─── AnnotationSchema (discriminated union) ───────────────────────────────────

describe('AnnotationSchema', () => {
  it('parses a highlight via the union', () => {
    const result = AnnotationSchema.parse(validHighlight);
    expect(result.type).toBe('highlight');
  });

  it('parses a drawing via the union', () => {
    const result = AnnotationSchema.parse(validDrawing);
    expect(result.type).toBe('drawing');
  });

  it('rejects an unknown type', () => {
    expect(() => AnnotationSchema.parse({ type: 'unknown', id: '1' })).toThrow();
  });
});

// ─── GetSessionResponseSchema ─────────────────────────────────────────────────

describe('GetSessionResponseSchema', () => {
  it('parses a full valid session response', () => {
    const result = GetSessionResponseSchema.parse(validSession);
    expect(result.session_id).toBe('sess-1');
    expect(result.annotations).toHaveLength(2);
  });

  it('parses with empty annotations array', () => {
    const result = GetSessionResponseSchema.parse({ ...validSession, annotations: [] });
    expect(result.annotations).toEqual([]);
  });

  it('rejects missing original_url', () => {
    const { original_url: omittedOriginalUrl, ...missing } = validSession;
    expect(omittedOriginalUrl).toBe(validSession.original_url);
    expect(() => GetSessionResponseSchema.parse(missing)).toThrow();
  });

  it('rejects invalid annotation type inside annotations array', () => {
    expect(() =>
      GetSessionResponseSchema.parse({
        ...validSession,
        annotations: [{ type: 'bogus' }],
      }),
    ).toThrow();
  });
});

describe('highlights saved by the first version', () => {
  const parse = (annotation: object) =>
    GetSessionResponseSchema.parse({ ...validSession, annotations: [annotation] }).annotations[0];

  it('fills in a colour and a text-only selector', () => {
    expect(parse({ type: 'highlight', id: 'h1', text: 'hello' })).toEqual({
      type: 'highlight',
      id: 'h1',
      text: 'hello',
      color: 'yellow',
      selector: { exact: 'hello', prefix: '', suffix: '', blockSelector: 'body' },
    });
  });

  it('leaves complete highlights alone and still rejects damaged ones', () => {
    expect(parse(validHighlight)).toEqual(validHighlight);
    expect(() => parse({ type: 'highlight', id: 'h1', text: 'x', color: 'pink' })).toThrow();
  });
});

// ─── CreateSessionResponseSchema ─────────────────────────────────────────────

describe('CreateSessionResponseSchema', () => {
  it('parses a valid response', () => {
    const result = CreateSessionResponseSchema.parse({ session_id: 'new-1' });
    expect(result.session_id).toBe('new-1');
  });

  it('rejects missing session_id', () => {
    expect(() => CreateSessionResponseSchema.parse({})).toThrow();
  });
});

// ─── SaveAnnotationsResponseSchema ───────────────────────────────────────────

describe('SaveAnnotationsResponseSchema', () => {
  it('parses ok:true without share_url', () => {
    const result = SaveAnnotationsResponseSchema.parse({ ok: true });
    expect(result.ok).toBe(true);
    expect(result.share_url).toBeUndefined();
  });

  it('parses ok:true with share_url', () => {
    const result = SaveAnnotationsResponseSchema.parse({
      ok: true,
      share_url: 'https://example.com/share/abc',
    });
    expect(result.share_url).toBe('https://example.com/share/abc');
  });

  it('rejects missing ok field', () => {
    expect(() => SaveAnnotationsResponseSchema.parse({ share_url: 'x' })).toThrow();
  });
});
