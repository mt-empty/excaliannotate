import { describe, it, expect, vi } from 'vitest';
import { LEAVE_EVENT, matchPath, Router } from '../router';

describe('matchPath', () => {
  it('matches root', () => expect(matchPath('/', '/')).toEqual({}));
  it('extracts params', () =>
    expect(matchPath('/annotate/:id', '/annotate/a%20b')).toEqual({ id: 'a b' }));
  it('rejects mismatches', () => {
    expect(matchPath('/annotate/:id', '/other/1')).toBeNull();
    expect(matchPath('/annotate/:id', '/annotate')).toBeNull();
  });
});

describe('leaving a page', () => {
  /** jsdom moves through history asynchronously. */
  const settle = () => new Promise((r) => setTimeout(r, 30));

  it('can be refused, for links as well as Back and Forward', async () => {
    history.replaceState(null, '', '/');
    const outlet = document.createElement('div');
    const cleanup = vi.fn();
    const page = (name: string) => (el: HTMLElement) => {
      el.textContent = name;
      return cleanup;
    };
    const router = new Router(outlet, [
      { path: '/', render: page('home') },
      { path: '/a', render: page('a') },
      { path: '/b', render: page('b') },
    ]);
    router.start();
    router.navigate('/a');
    router.navigate('/b');
    history.back();
    await settle();
    expect(outlet.textContent).toBe('a');

    let stay = true;
    const asked = vi.fn((e: Event) => stay && e.preventDefault());
    outlet.addEventListener(LEAVE_EVENT, asked);
    cleanup.mockClear();
    const moves = [() => history.back(), () => history.forward(), () => router.navigate('/')];
    for (const move of moves) {
      move();
      await settle();
      expect(outlet.textContent).toBe('a');
      expect(location.pathname).toBe('/a');
    }
    expect(asked).toHaveBeenCalledTimes(3); // moving back again doesn't ask twice
    expect(cleanup).not.toHaveBeenCalled();

    stay = false;
    history.back();
    await settle();
    expect(outlet.textContent).toBe('home');
    expect(location.pathname).toBe('/');
    history.forward();
    await settle();
    expect(outlet.textContent).toBe('a');
  });
});
