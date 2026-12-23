import { describe, it, expect } from 'vitest';
import { matchPath } from '../router';

describe('matchPath', () => {
  it('matches root', () => expect(matchPath('/', '/')).toEqual({}));
  it('extracts params', () =>
    expect(matchPath('/annotate/:id', '/annotate/a%20b')).toEqual({ id: 'a b' }));
  it('rejects mismatches', () => {
    expect(matchPath('/annotate/:id', '/other/1')).toBeNull();
    expect(matchPath('/annotate/:id', '/annotate')).toBeNull();
  });
});
