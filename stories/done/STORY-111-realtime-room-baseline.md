---
id: STORY-111
title: Realtime room baseline with reliable edits and lossy presence
phase: E
status: superseded
closed: 2026-07-11
spec:
branch: story/111-realtime-room-baseline
---

## Goal
Introduce collaboration rooms where edits are reliable and presence updates are lightweight.

## Acceptance Criteria
- [x] Room/session channel supports reliable create/update/delete annotation operations
- [x] Presence channel sends cursor/viewport updates as lossy throttled messages
- [x] Slow clients do not backlog presence messages
- [x] Basic participant presence indicator appears in UI
- [x] Collaboration transport failures are surfaced non-destructively to user

## Out of Scope
- Permission/role management
- Voice/video collaboration

## Notes
- Socket transport choice can be Socket.IO or equivalent websocket abstraction

## Superseded (2026-07-11)
All acceptance criteria above were implemented (`backend/src/realtime.rs`,
`backend/src/api/realtime.rs`, WebSocket lifecycle in
`frontend/src/pages/AnnotatePage.tsx`), then deliberately removed to keep the
app single-user-simple with no realtime transport. See
`stories/open/STORY-120-multi-device-conflict-detection.md` for the deferred
multi-device edit-conflict scenario that motivated this work.
