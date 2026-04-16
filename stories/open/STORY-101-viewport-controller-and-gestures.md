---
id: STORY-101
title: Viewport controller and gesture model
phase: A
status: open
spec:
branch: story/101-viewport-controller-and-gestures
---

## Goal
Pan/zoom interactions feel effortless and never conflict with annotation creation.

## Acceptance Criteria
- [ ] Wheel zoom anchors at cursor position in the annotation viewport
- [ ] Holding Space temporarily switches to pan mode and returns to prior tool on release
- [ ] Fit-to-page and reset-view controls exist and produce stable viewport state
- [ ] Zoom percentage is visible and updates in real time
- [ ] Viewport transform math is centralized in a single module/service (no duplicated ad-hoc transforms)

## Out of Scope
- Minimap implementation
- Collaboration-aware viewport syncing

## Notes
- Keep transform utilities isolated so later collaboration can broadcast viewport intent
- Prefer deterministic conversion helpers: screen <-> world <-> document
