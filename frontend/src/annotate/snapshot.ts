import { HIGHLIGHT_CSS } from './highlights';

const TOOL_ATTRIBUTE = 'data-excaliannote-tool';

/** While highlighting, every bit of text can be selected, including inside links. */
const SNAPSHOT_CSS = `
${HIGHLIGHT_CSS}
[${TOOL_ATTRIBUTE}='highlight'] body, [${TOOL_ATTRIBUTE}='highlight'] body * {
  cursor: text !important;
  user-select: text !important;
  -webkit-user-drag: none !important;
}
`;

/** Remove CSP <meta> tags, which would block the styles added below. */
export function stripCsp(html: string): string {
  return html.replace(
    /<meta[^>]+http-equiv=["']?content-security-policy["']?[^>]*>/gi,
    '',
  );
}

export function setSnapshotTool(doc: Document, tool: string) {
  doc.documentElement.setAttribute(TOOL_ATTRIBUTE, tool);
}

/** Add highlight styles, and stop links from navigating the snapshot away. */
export function prepareSnapshot(doc: Document, pageUrl: string, canFollowLinks: () => boolean) {
  const style = doc.createElement('style');
  style.textContent = SNAPSHOT_CSS;
  doc.head.append(style);

  doc.addEventListener('click', (e) => {
    const link = (e.target as Element | null)?.closest?.('a[href], area[href]');
    if (!link) return;
    e.preventDefault();
    if (!canFollowLinks()) return;

    let url: URL;
    try {
      url = new URL(link.getAttribute('href')!, pageUrl);
    } catch {
      return;
    }
    if (url.hash && url.href.split('#')[0] === pageUrl.split('#')[0]) {
      doc.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView();
    } else if (url.protocol === 'http:' || url.protocol === 'https:') {
      window.open(url.href, '_blank', 'noopener,noreferrer');
    }
  });
}
