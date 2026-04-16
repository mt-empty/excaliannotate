---
id: STORY-104
title: History safety net with redo and command semantics
phase: A
status: open
spec:
branch: story/104-history-redo-command-semantics
---

## Goal
Undo and redo are instant, reliable, and semantically consistent across annotation actions.

## Acceptance Criteria
- [ ] Ctrl+Z undoes the latest undoable command
- [ ] Ctrl+Shift+Z redoes the latest undone command
- [ ] Redo stack is cleared when a new command is committed after undo
- [ ] Toolbar exposes both Undo and Redo actions with disabled states when unavailable
- [ ] Undo/redo behavior is consistent for both highlight and drawing operations

## Out of Scope
- Undo/redo across browser reloads
- Undo/redo for transient UI-only state (panel open/close)

## Notes
- Prefer a command-based history model that can later back collaboration operations
