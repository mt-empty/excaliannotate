---
id: STORY-102
title: Tool state machine and ghost-preview commit flow
phase: A
status: open
spec:
branch: story/102-tool-state-machine-and-ghost-previews
---

## Goal
Creation tools share a predictable state machine: idle, preview, commit, cancel, edit.

## Acceptance Criteria
- [ ] A single source of truth exists for active tool and sub-state transitions
- [ ] Creation tools render translucent ghost previews while dragging
- [ ] Esc cancels in-progress creation without side effects
- [ ] Mouse up/touch end commits creation and leaves object immediately editable/selected
- [ ] Active tool is visually explicit (cursor and toolbar state always match)

## Out of Scope
- Adding new annotation types beyond existing primitives
- Collaboration broadcasts for tool-state events

## Notes
- This story should reduce mode bugs and duplicated tool-specific transition logic
