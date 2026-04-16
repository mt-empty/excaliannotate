---
id: STORY-110
title: Operation schema for reliable sync
phase: D
status: open
spec:
branch: story/110-operation-schema-for-sync
---

## Goal
Define and adopt a serializable operation model reusable by history and collaboration.

## Acceptance Criteria
- [ ] Operation schema exists for create/update/delete annotation changes
- [ ] Operations include revision metadata required for conflict handling
- [ ] Undo/redo can be represented in terms of operation inverses
- [ ] Backend API contracts document operation payload expectations
- [ ] Existing save/load behavior continues to function during migration

## Out of Scope
- Full CRDT implementation
- Multi-document transactions

## Notes
- Keep schema forward-compatible for websocket transport
