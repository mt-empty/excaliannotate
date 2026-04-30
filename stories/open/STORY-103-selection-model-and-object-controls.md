---
id: STORY-103
title: Basic object selection and deletion
phase: A
status: open
spec:
branch: story/103-selection-model-and-object-controls
---

## Goal
Users can click a drawn shape to select it and press Delete/Backspace to remove it.

## Acceptance Criteria
- [ ] Clicking a Konva shape in default mode selects it and shows a visible selection indicator (e.g. dashed stroke or transformer box)
- [ ] Clicking the canvas background deselects the current selection
- [ ] Pressing Delete or Backspace with a shape selected removes it from the layer and pushes an undo entry
- [ ] Only one shape is selectable at a time (multi-select is out of scope)

## Out of Scope
- Shift-click multi-select
- Drag-lasso selection
- Lock/unlock or hide/show per object
- Transform handles or resize controls

## Notes
- Use Konva `Transformer` for the selection indicator; configure it with `resizeEnabled: false, rotateEnabled: false` to keep it visual-only for now
