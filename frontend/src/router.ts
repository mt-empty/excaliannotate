export interface Route {
  /** Path pattern, e.g. `/annotate/:sessionId`. */
  path: string;
  /** Renders the page into `outlet`; may return a cleanup function. */
  render: (outlet: HTMLElement, params: Record<string, string>) => void | (() => void);
}

export function matchPath(
  pattern: string,
  pathname: string,
): Record<string, string> | null {
  const want = pattern.split('/').filter(Boolean);
  const have = pathname.split('/').filter(Boolean);
  if (want.length !== have.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(':')) params[want[i].slice(1)] = decodeURIComponent(have[i]);
    else if (want[i] !== have[i]) return null;
  }
  return params;
}

/**
 * Sent to the outlet before leaving a page. Call `preventDefault()` to stay.
 */
export const LEAVE_EVENT = 'page:leave';

export class Router {
  private outlet: HTMLElement;
  private routes: Route[];
  private cleanup: void | (() => void) = undefined;
  /** Position in the browser history, so that Back and Forward can be reversed. */
  private index = 0;

  constructor(outlet: HTMLElement, routes: Route[]) {
    this.outlet = outlet;
    this.routes = routes;
  }

  start() {
    this.index = historyIndex() ?? 0;
    history.replaceState({ index: this.index }, '');
    window.addEventListener('popstate', () => this.onHistoryMove());
    document.addEventListener('click', (e) => {
      const a = (e.target as Element).closest?.('a[data-link]');
      if (!(a instanceof HTMLAnchorElement) || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      this.navigate(a.getAttribute('href') ?? '/');
    });
    this.resolve();
  }

  navigate(path: string) {
    if (!this.mayLeave()) return;
    history.pushState({ index: ++this.index }, '', path);
    this.resolve();
  }

  private onHistoryMove() {
    const index = historyIndex();
    if (index === undefined) {
      // Only the #fragment was edited, which is still the same page
      history.replaceState({ index: this.index }, '');
      return;
    }
    if (index === this.index) return; // back where we were, after staying
    if (!this.mayLeave()) {
      // The browser has already moved, so move it back
      history.go(this.index - index);
      return;
    }
    this.index = index;
    this.resolve();
  }

  private mayLeave(): boolean {
    return this.outlet.dispatchEvent(new Event(LEAVE_EVENT, { cancelable: true }));
  }

  private resolve() {
    if (typeof this.cleanup === 'function') this.cleanup();
    this.cleanup = undefined;
    this.outlet.replaceChildren();
    for (const route of this.routes) {
      const params = matchPath(route.path, location.pathname);
      if (params) {
        this.cleanup = route.render(this.outlet, params);
        return;
      }
    }
    this.outlet.textContent = 'Not found';
  }
}

function historyIndex(): number | undefined {
  const index = (history.state as { index?: unknown } | null)?.index;
  return typeof index === 'number' ? index : undefined;
}
