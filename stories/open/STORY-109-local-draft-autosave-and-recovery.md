---
id: STORY-109
title: Local draft autosave and recovery UX
phase: D
status: open
spec:
branch: story/109-local-draft-autosave-and-recovery
---

## Goal
Provide local-first confidence by preventing data loss during accidental refreshes or failures.

## Acceptance Criteria
- [ ] Local draft state is autosaved during annotation edits
- [ ] On page reopen, user is prompted to recover local draft when it differs from server state
- [ ] Recovery flow allows keep-local, keep-server, or discard choices
- [ ] Save status clearly distinguishes local draft state vs remote sync state
- [ ] Recovery logic is covered by automated tests

## Out of Scope
- Cross-device draft sync
- Encrypted draft storage

## Notes
- Keep local-draft format compatible with existing annotation schema
