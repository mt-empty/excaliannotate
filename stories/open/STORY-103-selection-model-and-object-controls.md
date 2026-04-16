---
id: STORY-103
title: Selection model scalability and object controls
phase: A
status: open
spec:
branch: story/103-selection-model-and-object-controls
---

## Goal
Selection behavior scales from single object edits to efficient batch workflows.

## Acceptance Criteria
- [ ] Click selects one object
- [ ] Shift-click toggles object membership in current selection
- [ ] Drag-lasso can select multiple objects within viewport
- [ ] Selected objects can be locked/unlocked to prevent accidental edits
- [ ] Selected objects can be hidden/shown without deleting data

## Out of Scope
- Group/ungroup semantics for compound objects
- Cross-document selection operations

## Notes
- Keep selection logic decoupled from renderer internals where possible
