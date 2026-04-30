---
id: STORY-115
title: Viewport controls with zoom, pan, and shortcuts
phase: G
status: open
spec:
branch: story/115-viewport-controls-zoom-pan-shortcuts
---

## Goal
Make navigation feel like a drawing app by adding explicit view controls and hand-tool panning without risking annotation coordinate drift.

## Acceptance Criteria
- [ ] Toolbar includes safe viewport controls: Top, Middle, Bottom, and Reset View actions with current view label
- [ ] Keyboard shortcuts support viewport jumps: `1` (Top), `2` (Middle), `3` (Bottom), `0` (Reset View)
- [ ] Holding Space enables drag-to-pan in the annotation viewport (grab cursor), without changing draw data
- [ ] View controls affect snapshot and overlay consistently (scroll-only, no coordinate scaling)
- [ ] Existing drawing/highlight/select interactions continue to work after viewport moves

## Out of Scope
- Minimap or birds-eye navigator
- Visual coordinate scaling / canvas zoom transforms

## Notes
- Keep zoom clamped to a practical range (for example 50%-200%)
- Prioritize predictable UX over perfect mathematical centering
