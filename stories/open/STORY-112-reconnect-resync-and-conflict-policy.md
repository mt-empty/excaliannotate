---
id: STORY-112
title: Reconnect, resync, and conflict policy
phase: E
status: open
spec:
branch: story/112-reconnect-resync-and-conflict-policy
---

## Goal
Ensure collaboration sessions recover cleanly after disconnects and resolve conflicts predictably.

## Acceptance Criteria
- [ ] Client reconnect triggers state resync without full page reload
- [ ] Conflict strategy is documented and implemented (authoritative server + optimistic UI)
- [ ] Out-of-order or duplicate operations are handled safely
- [ ] User receives non-blocking UI feedback for reconnecting/resynced states
- [ ] Automated tests cover at least one reconnect and one conflict scenario

## Out of Scope
- CRDT merge semantics
- Offline multi-hour editing sessions

## Notes
- This story finalizes collaboration reliability guarantees
