---
id: STORY-120
title: Multi-device edit conflicts
status: parked
---

## Goal
Avoid silently overwriting your own work when one session is edited from two devices. Today the last save wins and the earlier one is lost. Realtime sync is out of scope.

## Acceptance Criteria
- [ ] Saving from a stale copy is detected rather than blindly overwriting
- [ ] The user is told the session changed elsewhere and can choose which version to keep
- [ ] Normal single-device saving is unaffected

## Out of Scope
- Realtime transport, merging concurrent edits, accounts.

## Open Questions
- Is a simple per-session version number enough, or do devices need identities?
