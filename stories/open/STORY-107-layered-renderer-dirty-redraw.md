---
id: STORY-107
title: Layered renderer and dirty-region redraw
phase: C
status: open
spec:
branch: story/107-layered-renderer-dirty-redraw
---

## Goal
Improve runtime responsiveness by separating layers and redrawing only dirty regions.

## Acceptance Criteria
- [ ] Renderer is structured into logical layers (base document, annotations, selection/hover)
- [ ] Dirty-layer redraw avoids full-scene repaint for localized edits
- [ ] Geometry-to-path conversions are cached for reusable objects
- [ ] Performance instrumentation exists for core interactions (create, drag, zoom)
- [ ] No functional regressions in existing drawing/highlight behaviors

## Out of Scope
- WebGL rewrite
- Cross-tab shared render cache

## Notes
- Preserve deterministic output while introducing caching
