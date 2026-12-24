---
id: STORY-001
title: Core annotation tools
status: done
---

## Goal
Open a captured page, mark it up, save it, and find it unchanged when you come back.

## Acceptance Criteria

**Highlight**
- [x] With the Highlight tool active, releasing a text selection highlights it
- [x] Picking the Highlight tool with text already selected highlights that text
- [x] Three highlight colours are available

**Draw**
- [x] Pen, box and arrow show a faint preview while dragging and commit on release
- [x] Escape cancels a shape in progress and leaves nothing in the undo history
- [x] Drawings stay aligned with the page while it scrolls, including on long pages

**Erase and undo**
- [x] The eraser removes both shapes and highlights
- [x] Undo and redo cover highlighting, drawing and erasing, from the toolbar and keyboard
- [x] A new action after an undo discards the redo history

**Save**
- [x] Save (button or Ctrl/Cmd+S) is available only when there are unsaved changes
- [x] A failed save keeps the changes and shows why
- [x] Reloading a saved session restores its highlights and drawings
- [x] Closing the tab or clicking Home with unsaved changes asks first

**Snapshot**
- [x] Scripts in a snapshot cannot run
- [x] Links open in a new tab in Read mode and do nothing while annotating
- [x] Shortcuts work whether focus is in the app or the snapshot

**Existing sessions**
- [x] Every session annotated with the old frontend opens
- [x] Highlights that can't be located are reported, and kept when saving

## Out of Scope
- Selecting or moving shapes, draft recovery, zoom and pan, notes.
