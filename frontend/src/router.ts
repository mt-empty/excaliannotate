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

export class Router {
  private outlet: HTMLElement;
  private routes: Route[];
  private cleanup: void | (() => void) = undefined;

  constructor(outlet: HTMLElement, routes: Route[]) {
    this.outlet = outlet;
    this.routes = routes;
  }

  start() {
    window.addEventListener('popstate', () => this.resolve());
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
    history.pushState(null, '', path);
    this.resolve();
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
