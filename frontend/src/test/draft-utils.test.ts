import { describe, expect, test } from 'vitest';
import type { Annotation } from '../services/schemas';
import {
  annotationsEqual,
  draftStorageKey,
  parseDraft,
  serializeDraft,
} from '../lib/draft-utils';

const sampleAnnotations: Annotation[] = [
  {
    type: 'highlight',
    id: 'h1',
    color: 'yellow',
    text: 'example',
    selector: {
      exact: 'example',
      prefix: 'pre',
      suffix: 'suf',
      blockSelector: 'p:nth-of-type(1)',
    },
  },
];

describe('draft-utils recovery helpers', () => {
  test('builds a stable draft storage key', () => {
    expect(draftStorageKey('abc')).toBe('excaliannotate:draft:abc');
  });

  test('serializes and parses draft payload', () => {
    const raw = serializeDraft('abc', sampleAnnotations);
    const parsed = parseDraft(raw);

    expect(parsed).not.toBeNull();
    expect(parsed?.sessionId).toBe('abc');
    expect(parsed?.annotations).toEqual(sampleAnnotations);
    expect(typeof parsed?.updatedAt).toBe('string');
  });

  test('returns null for malformed drafts', () => {
    expect(parseDraft('{"invalid":true}')).toBeNull();
    expect(parseDraft('not-json')).toBeNull();
    expect(parseDraft(null)).toBeNull();
  });

  test('compares annotation snapshots by value', () => {
    expect(annotationsEqual(sampleAnnotations, sampleAnnotations)).toBe(true);
    expect(annotationsEqual(sampleAnnotations, [])).toBe(false);
  });
});
