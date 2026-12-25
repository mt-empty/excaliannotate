# Architecture

Excaliannote captures a copy of a web page and lets you mark it up. It is a single-user app: no accounts, and the last save wins.

## From capture to save

1. The home page posts a URL to the backend.
2. The backend checks the address, runs SingleFile in a Docker container, and stores the resulting self-contained HTML as a session in SQLite.
3. The annotate page loads the session, shows the HTML in an iframe, and puts the saved annotations back on top.
4. Saving sends the complete list of annotations, which replaces the stored one.

| Endpoint | Purpose |
|---|---|
| `POST /api/sessions/from-url` | Capture a page |
| `GET /api/sessions/{id}` | Snapshot and annotations |
| `POST /api/sessions/{id}/annotations` | Replace the annotations |
| `GET /health` | Health check |
| `GET /test-snapshot?url=` | Try a capture without storing it |

Development builds also mount [ashurbanipal](https://github.com/mt-empty/ashurbanipal), a read-only database browser, through the default `devtools` feature. It has no login, so other websites are kept out: it sends no CORS headers and only answers requests addressed to an IP or `localhost`. The Docker image is built without it.

In development, the frontend's Vite server passes `/api` on to the backend, so the browser only needs to reach port 5173.

## Captures

A captured page is untrusted, and its scripts run while it is captured. Checking the submitted address isn't enough to keep it away from private services: it can redirect, embed other addresses, or have a name that later resolves differently.

**The capture container has no network.** Its only connection is a socket to a proxy inside the backend (`egress.rs`), which looks up every address itself and connects only to public ones. `capture-relay.mjs` is loaded into the container and routes both the browser and SingleFile's own downloads through that socket. Anything that ignores it can't connect at all.

The socket is in a folder mounted into the container. When the backend itself runs in Docker, that has to be a volume both can see: `CAPTURE_DIR` is where the backend has it, `CAPTURE_VOLUME` is its name for Docker.

The backend downloads the SingleFile image when it starts. A capture requested before that finishes waits briefly, then asks the user to try again.

A capture that times out, grows too large, or is abandoned by the user has its container removed.

## Annotate page

`frontend/src/pages/annotate.ts` owns the toolbar, saving and keyboard shortcuts. The work is done in `frontend/src/annotate/`:

| Module | Responsibility |
|---|---|
| `snapshot.ts` | Prepares the iframe's document: styles, and what links do |
| `highlights.ts` | Text highlights, painted with the CSS Custom Highlight API |
| `text-quote.ts` | Describes selected text so it can be found again |
| `drawing.ts` | Pen, box, arrow and eraser, using Konva |
| `selection-popup.ts` | Offers highlight colours beside the page when text is selected |
| `background-picker.ts` | Chooses what the page lies on |
| `history.ts` | Undo and redo, and whether there are unsaved changes |

**The page is 1024px wide**, with margins for the tools, whenever the window has room (`PAGE_WIDTH` in `annotate.ts`). The margins shrink the page below that, and under 1200px they are dropped: colours move below the page.

**Selecting text changes nothing by itself.** The Select tool shows a popup in a margin, and only picking a colour there makes a highlight. The Highlight tool makes one straight away.

**The snapshot can't run scripts.** Its iframe has `sandbox="allow-same-origin"`: the app can reach into the page, but nothing in the page can run.

**The drawing canvas lies over the iframe, not inside it.** Browsers don't display a `<canvas>` in a document that can't run scripts. While a drawing tool is active the canvas receives the pointer and passes wheel scrolling on to the page.

**The canvas covers only the visible area.** It shifts its contents as the page scrolls, because a canvas as tall as a long page exceeds browser limits.

**Some pages scroll inside a panel** rather than as a whole. A shape started on a scrolling panel at least half the height of the view is tied to that panel and moves with it. Shapes over smaller ones, such as code samples, stay with the page.

**Every edit is a command** that has already been applied and knows how to undo itself. The page has unsaved changes whenever the latest command isn't the one that was latest at the last save. From sending a save until the server confirms one, everything counts as unsaved, because a request that seems to fail may still have been stored.

## Backgrounds

`frontend/src/lib/theme.ts` sets `data-theme` and `data-pattern` on `<html>`, and `index.css` has the colours for each. Until the user picks one, a device set to dark gets Dusk and any other gets Paper. The choice is kept in the browser's local storage, not with the session.

## Saved annotations

`frontend/src/services/schemas.ts` defines the format, and `Annotation` in `backend/src/models.rs` mirrors it. The backend rejects anything else with a 400. Change both together.

- **Highlight:** `{ type, id, color, text, selector: { exact, prefix, suffix, blockSelector } }`. Restoring looks for the exact text in the described block, then in the whole page, and uses the surrounding text to choose between repeats.
- **Drawing:** `{ type, canvas }`, where `canvas` is a Konva stage as JSON. Shapes use the snapshot's document coordinates. Those tied to a panel are in a `Group` with a `panel` selector, and use coordinates within the panel's content.

Two older formats still load: highlights with only `id` and `text`, and drawings that contain a Konva `Transformer`. Annotations that can't be shown are reported and kept when saving.

## Known limits

- **SingleFile version:** the image is pinned to 2.0.83. Captures through the proxy time out with 2.39.0.
- **Captures:** if the backend itself is killed during a capture, that container runs until SingleFile finishes or gives up. The proxy needs Unix sockets shared with Docker, which was only tested on Linux.
- **Access:** anyone who can reach the backend can use it, including the database browser in development builds. Set `CORS_ALLOWED_ORIGINS` outside development, and don't expose it publicly: there is no login.
- **Page width:** drawings don't follow text when a page reflows, so they can shift in a window too narrow for the full 1024px, and those saved before that width was fixed can be off. Highlights always follow their text.
- **Unsaved changes:** leaving asks first, but nothing is recovered after a crash.
- **Browsers:** tested in Chrome only.
