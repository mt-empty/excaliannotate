Here is the complete architectural outline for the **Same-Origin Iframe** approach. I have broken it down into the distinct phases of the lifecycle so you can easily target specific mechanisms in your critique.



---

### Phase 1: Ingestion & Mounting
**Goal:** Safely load a 50MB HTML string into the DOM without locking the main thread or causing layout thrashing.

* **Blob URL Generation:** The parent application converts the backend HTML string into a `Blob` (`type: 'text/html'`) and generates a URL via `URL.createObjectURL()`.
* **The Container:** Mount a standard `<iframe src={blobUrl}>`. 
    * *Crucially:* No `sandbox` attribute is used. Because it's a Blob URL spawned by the parent, it inherits the parent's origin, unlocking direct, synchronous DOM access.
* **Cleanup:** The parent component must explicitly call `URL.revokeObjectURL()` on unmount to prevent massive memory leaks.

### Phase 2: Injection & Layout (The "Agentless" Setup)
**Goal:** Overlay the annotation tools seamlessly without breaking the snapshot's native scrolling or layout.

* **The Handshake:** The parent app listens for the iframe's `onload` event. Once fired, the parent directly accesses `iframeRef.current.contentDocument` and `contentWindow`.
* **CSS Injection:** The parent app creates a `<style>` element containing the `::highlight(review-annotation)` rules and appends it to `iframeDocument.head`.
* **Canvas Injection:** The parent app creates a `<canvas>` element and appends it as the last child of `iframeDocument.body`.
* **The Scroll Sync Strategy:** * The iframe handles its own native scrolling (no parent-wrapper hacks needed).
    * The injected `<canvas>` is styled with `position: absolute`, `top: 0`, `left: 0`, and `pointer-events: none`.
    * *The Catch:* The canvas must cover the *entire scrollable document*, not just the viewport. The parent app must attach a `ResizeObserver` to `iframeDocument.body`. Whenever the document height changes (e.g., due to snapshot hydration or lazy-loaded images), the observer updates the `<canvas>` width/height attributes to match `iframeDocument.documentElement.scrollHeight`.

### Phase 3: Text Highlighting Execution
**Goal:** Capture semantic text selections natively.

* **Event Delegation:** The parent app attaches a `pointerup` or `selectionchange` listener directly to `iframeDocument`.
* **Capture & Scope:** When text is selected, the parent calls `iframeWindow.getSelection()`. (It *must* use the iframe's window object, not the parent's, otherwise the selection returns null).
* **Applying the Highlight:** The parent converts the selection to a `Range`, creates a new `Highlight` object, and registers it to the iframe's CSS registry: `iframeWindow.CSS.highlights.set('review-annotation', highlightObject)`.

### Phase 4: Drawing Execution (Fabric/Konva)
**Goal:** Enable free-drawing and shapes over the document.

* **Initialization:** The parent app initializes the Fabric.js or Konva.js instance, but instead of passing a local DOM ID, it passes the reference to the `<canvas>` element that was injected into the iframe.
* **Mode Toggling (Read vs. Draw):** * **Read/Highlight Mode:** Canvas has `pointer-events: none`. Users can scroll and select text normally.
    * **Draw Mode:** Parent toggles the canvas to `pointer-events: auto` and applies `user-select: none` to the `iframeDocument.body`. This intercepts all mouse events for drawing and prevents accidental text selection while dragging the cursor.

### Phase 5: Persistence Data Model
**Goal:** Serialize the edits to send back to the backend.

* **Drawing Data:** The parent calls the native export method on the canvas instance (e.g., `fabricCanvas.toJSON()`). This outputs an array of objects (lines, rectangles) mapped to the absolute pixel coordinates of the iframe's full document height.
* **Highlight Data:** Because the snapshot scripts might slightly mutate the DOM on load, raw XPath is too brittle. The parent converts the saved `Range` objects into W3C Web Annotation `TextQuoteSelectors` (storing the exact string, prefix, and suffix) paired with a robust CSS selector for the nearest block-level parent element.

---

**Have at it. Where do you see the bottlenecks, edge cases, or logical flaws in this setup?**