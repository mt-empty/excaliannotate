---
id: STORY-111
title: Realtime room baseline with reliable edits and lossy presence
phase: E
status: open
spec:
branch: story/111-realtime-room-baseline
---

## Goal
Introduce collaboration rooms where edits are reliable and presence updates are lightweight.

## Acceptance Criteria
- [ ] Room/session channel supports reliable create/update/delete annotation operations
- [ ] Presence channel sends cursor/viewport updates as lossy throttled messages
- [ ] Slow clients do not backlog presence messages
- [ ] Basic participant presence indicator appears in UI
- [ ] Collaboration transport failures are surfaced non-destructively to user

## Out of Scope
- Permission/role management
- Voice/video collaboration

## Notes
- Socket transport choice can be Socket.IO or equivalent websocket abstraction
