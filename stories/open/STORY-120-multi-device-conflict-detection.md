---
id: STORY-120
title: Detect and resolve concurrent same-user multi-device edits (no realtime)
phase: I
status: open
spec:
branch: story/120-multi-device-conflict-detection
---

## Context

This story captures a scenario surfaced while reviewing `realtime.rs`, before the
decision to remove realtime collaboration (see removal notes tracked alongside
this story / STORY-111 / STORY-112, which are being retired). It is intentionally
**not** scoped for immediate implementation — it's parked here so the reasoning
isn't lost.

The scenario: **the same person opens the same annotation session on two
devices** (e.g. laptop + tablet, or two browser tabs), edits on both, and saves
from both — with no realtime channel connecting them.

### Why this is a real problem, not just an edge case

The app currently has **no authentication and no user-identity concept at all**.
A "session" is identified purely by its `session_id` in the URL
(`backend/src/models.rs`, `sessions` table). Anyone with the URL — including the
same person on a second device — is just another client hitting the same REST
endpoints. There is nothing today that distinguishes "my other device" from "a
different collaborator" from "a stale browser tab I forgot about."

### Current persistence behavior (post-realtime-removal baseline)

Once realtime is removed, the only persistence path is:

- `GET /api/sessions/:id` — loads `annotations_json` as-is (`backend/src/api/sessions.rs:112-131`)
- `POST /api/sessions/:id/annotations` — **blind full-blob overwrite**, no version/etag/timestamp check of any kind (`backend/src/api/sessions.rs:135-155`, `crate::db::update_annotations`)
- Frontend save is manual, triggered by the toolbar Save button (`handleSave`, `frontend/src/pages/AnnotatePage.tsx:581-587`), which POSTs the entire current annotation set and clears the local draft.
- There's a local-only draft/recovery mechanism (`frontend/src/lib/draft-utils.ts`, `AnnotatePage.tsx:198-204, 486-512`) keyed by `sessionId` in `localStorage`. This is **per-browser storage** — it does not travel between devices and cannot help two devices reconcile with each other, only a device reconciling with its own earlier unsaved state.

Put together: **last save wins, silently, with total data loss for whichever
device saves second.** There is no warning, no diff, no merge — the second
`POST` simply replaces the first device's work with its own snapshot, including
anything the first device added that the second device never saw.

This is strictly worse than the realtime path's behavior (which at least
detected version conflicts and forced a resync, even if it silently dropped
the loser's edit) — without realtime, there isn't even a *detection* step.

## Goal

Give the user a way to avoid silently clobbering their own work when editing
the same session from two devices without realtime sync, at whatever
persistence fidelity is cheapest to maintain given the app has no auth system.

## Acceptance Criteria

- [ ] Define what "the same user, two devices" even means in an app with no
      login — decide whether this story requires a lightweight identity
      primitive first (see Open Questions) or can be solved purely at the
      session/document level regardless of who's editing.
- [ ] `POST /api/sessions/:id/annotations` rejects (or flags) a save whose
      client-known base state is stale, instead of blindly overwriting —
      e.g. a `version` or `updated_at`/`ETag`-style precondition on the save
      request, analogous to the realtime path's `baseVersion` check but for
      the REST save endpoint.
- [ ] On a detected conflict, the frontend does **not** silently lose either
      side's edits — at minimum, surface a clear "this session changed
      elsewhere since you loaded it" prompt with a way to see what changed
      before overwriting (even a coarse "here's the server copy vs. your
      copy, pick one" is acceptable for a first pass — no merge UI required).
- [ ] Loading a session records enough state (e.g. last-known version/
      timestamp) that the client can later prove what it started from.
- [ ] Behavior is covered by a backend test (stale-save rejected) and a
      frontend test (conflict prompt shown, no silent overwrite).
- [ ] Existing single-device save/load flow is unaffected when there is no
      conflict (this must not reintroduce realtime infrastructure).

## Out of Scope

- Any realtime/websocket transport — this is explicitly a polling/REST-only
  story that assumes STORY-111/STORY-112 (realtime) have been removed.
- Field-level or CRDT merge of concurrent edits. Whole-document
  conflict *detection* only; resolution can be "pick a side."
- Full authentication/accounts. If an identity primitive is needed, keep it
  to the minimum that unblocks conflict detection (e.g. a per-session
  device/browser token), not a login system.
- Cross-session or multi-user permissions/sharing model.

## Open Questions

- Does "same user, two devices" need to be distinguishable from "two
  different people editing the same shared link"? If not (i.e. any two
  writers to a session should be conflict-checked the same way), this story
  simplifies to plain optimistic-concurrency on the save endpoint and the
  "same user" framing is just the motivating example, not a special case to
  detect.
- Is a version counter per session (simple `INTEGER` column bumped on each
  save) sufficient, or does the eventual multi-device story want per-device
  identifiers to say *which* device made which change (for a future
  merge/diff UI)?
- Should conflict detection also cover the snapshot/HTML content, or only
  `annotations_json` (the only thing that mutates post-capture today)?

## Notes

- This story intentionally leaves realtime collaboration (WebSockets,
  `RealtimeHub`, presence, live cursors) out of scope entirely. The project
  direction (per 2026-07-11 discussion) is to strip realtime infrastructure
  down to zero for now and keep the app single-user-simple; this story is the
  parked "come back to this later" note for the multi-device edge case that
  motivated the original realtime design, so the reasoning survives the
  removal.
- If/when this is picked up, re-read `backend/src/realtime.rs`'s
  `apply_edit` version/conflict logic (as it existed before removal, via git
  history on this file) for the shape of a `baseVersion` check — the REST
  equivalent can reuse the same mental model without needing a persistent
  socket.
