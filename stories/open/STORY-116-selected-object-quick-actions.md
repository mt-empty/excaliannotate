---
id: STORY-116
title: Selected object quick actions and keyboard ergonomics
phase: G
status: open
spec:
branch: story/116-selected-object-quick-actions
---

## Goal
Improve object-editing flow with Excalidraw-style quick actions for selected shapes.

## Acceptance Criteria
- [ ] With a shape selected, UI exposes quick actions for Duplicate, Bring to Front, Send to Back, and Delete
- [ ] Ctrl/Cmd + D duplicates selected shape with a small offset and keeps the duplicate selected
- [ ] Arrow keys nudge selected shape by 1px; Shift + Arrow nudges by 10px
- [ ] Z-order actions (front/back) are undoable via existing history model
- [ ] No action triggers when nothing is selected

## Out of Scope
- Multi-select grouping/ungrouping
- Rotation snapping / alignment guides

## Notes
- Reuse existing select mode and single-selection constraints
- Keep undo/redo semantics command-based
