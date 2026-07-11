---
id: STORY-112
title: Reconnect, resync, and conflict policy
phase: E
status: superseded
closed: 2026-07-11
spec:
branch: story/112-reconnect-resync-and-conflict-policy
---

## Goal
Ensure collaboration sessions recover cleanly after disconnects and resolve conflicts predictably.

## Acceptance Criteria
- [x] Client reconnect triggers state resync without full page reload
- [x] Conflict strategy is documented and implemented (authoritative server + optimistic UI)
- [x] Out-of-order or duplicate operations are handled safely
- [x] User receives non-blocking UI feedback for reconnecting/resynced states
- [x] Automated tests cover at least one reconnect and one conflict scenario

## Out of Scope
- CRDT merge semantics
- Offline multi-hour editing sessions

## Notes
- This story finalizes collaboration reliability guarantees

## Superseded (2026-07-11)
All acceptance criteria above were implemented (`backend/src/realtime.rs`,
`backend/src/api/realtime.rs`), then deliberately removed to keep the app
single-user-simple with no realtime transport. The multi-device edit-conflict
scenario that motivated this story is parked in
`stories/open/STORY-120-multi-device-conflict-detection.md` for a future
REST-only (non-realtime) treatment.
