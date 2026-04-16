---
id: STORY-106
title: Contextual inspector and collapsible left sidebar
phase: B
status: open
spec:
branch: story/106-contextual-inspector-and-left-sidebar
---

## Goal
Adopt progressive disclosure with contextual detail panes and efficient task navigation.

## Acceptance Criteria
- [ ] Right inspector appears when tool/object context requires detailed properties
- [ ] Left sidebar is collapsible and supports task/file navigation
- [ ] Left sidebar includes annotation list with filtering by label/status
- [ ] Inspector controls only show relevant fields for active tool or selected object
- [ ] Collapsing side panels returns focus to the viewport without losing current state

## Out of Scope
- Full audit history panel
- Multi-user moderation controls

## Notes
- Ensure keyboard focus and accessibility states are preserved when panels toggle
