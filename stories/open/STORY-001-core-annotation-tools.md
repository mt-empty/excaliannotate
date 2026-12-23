---
id: STORY-001
title: Core annotation tools
status: open
---

## Goal
Open a captured page, mark it up, save it, and find it unchanged when you come back.

## Acceptance Criteria

**Highlight**
- [ ] With the Highlight tool active, releasing a text selection highlights it
- [ ] Picking the Highlight tool with text already selected highlights that text
- [ ] Three highlight colours are available

**Draw**
- [ ] Pen, box and arrow show a faint preview while dragging and commit on release
- [ ] Escape cancels a shape in progress and leaves nothing in the undo history
- [ ] Drawings stay aligned with the page while it scrolls, including on long pages

**Erase and undo**
- [ ] The eraser removes both shapes and highlights
- [ ] Undo and redo cover highlighting, drawing and erasing, from the toolbar and keyboard
- [ ] A new action after an undo discards the redo history

**Save**
- [ ] Save (button or Ctrl/Cmd+S) is available only when there are unsaved changes
- [ ] A failed save keeps the changes and shows why
- [ ] Reloading a saved session restores its highlights and drawings
- [ ] Closing the tab or clicking Home with unsaved changes asks first

**Snapshot**
- [ ] Scripts in a snapshot cannot run
- [ ] Links open in a new tab in Read mode and do nothing while annotating
- [ ] Shortcuts work whether focus is in the app or the snapshot

**Existing sessions**
- [ ] Every session annotated with the old frontend opens
- [ ] Highlights that can't be located are reported, and kept when saving

## Out of Scope
- Selecting or moving shapes, draft recovery, zoom and pan, notes.
