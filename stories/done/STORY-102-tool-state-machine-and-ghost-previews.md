---
id: STORY-102
title: Tool state machine and ghost-preview commit flow
phase: A
status: done
spec:
branch: story/102-tool-state-machine-and-ghost-previews
---

## Goal
Creation tools share a predictable three-state machine: idle → dragging → committed. Cancel is always available with no side effects.

## Acceptance Criteria
- [ ] `useDrawingTools` tracks a `drawState: 'idle' | 'dragging' | 'committed'` sub-state alongside `mode`
- [ ] While `drawState === 'dragging'`, the in-progress shape renders at 50% opacity; on commit it returns to full opacity
- [ ] Pressing Esc during an active drag destroys the partial shape and produces no undo entry
- [ ] Mouse-up/touch-end commits the shape and resets `drawState` to `'idle'`
- [ ] Each draw tool sets a specific CSS cursor: `crosshair` for pen/rect/arrow, `text` for highlight, `default` for read

## Out of Scope
- Post-commit selection or transform handles (STORY-103)
- Adding new annotation types beyond pen/rect/arrow/highlight
- Collaboration broadcasts for tool-state events

## Notes
- Ghost opacity is controlled via `shape.opacity(0.5)` on mousedown and `shape.opacity(1)` on mouseup
- Esc handler in `AnnotatePage` must call a new `cancelDraw()` function exported from `useDrawingTools`
