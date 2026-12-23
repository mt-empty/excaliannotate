---
id: STORY-102
title: Predictable drawing tool flow
status: done
---

## Goal
Drawing tools behave the same way: start, preview, commit, with cancel always available.

## Acceptance Criteria
- [ ] In-progress shapes are visibly distinct from committed ones
- [ ] Escape cancels an in-progress shape and leaves no trace in history
- [ ] Releasing the pointer commits the shape
- [ ] Each tool shows a cursor that matches what it does
