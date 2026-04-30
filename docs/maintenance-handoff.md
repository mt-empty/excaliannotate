# Maintenance Handoff

## System Responsibilities

- Backend (`backend/`): session CRUD, snapshot ingest, annotation persistence, realtime room transport.
- Frontend (`frontend/`): iframe annotation UX, tool state machine, autosave recovery, realtime presence/status UI.
- Docs (`docs/`): architecture, roadmap, release checklist, performance budgets.

## Operational Runbook

1. Start services:
   - `docker compose up`
2. Backend local dev:
   - `cd backend && cargo run`
3. Frontend local dev:
   - `cd frontend && pnpm run dev`

## High-Risk Areas

- Iframe overlay pointer-events coordination between read/highlight/select/draw modes.
- Realtime conflict events (`system/conflict`) and resync payload application.
- Local draft overwrite conditions when server and local diverge.

## Debugging Entry Points

- Backend realtime handler: `backend/src/api/realtime.rs`
- Backend room consistency logic: `backend/src/realtime.rs`
- Frontend orchestration: `frontend/src/pages/AnnotatePage.tsx`
- Drawing/select/erase behavior: `frontend/src/hooks/useDrawingTools.ts`
- Highlight behavior: `frontend/src/hooks/useHighlightTools.ts`

## Ongoing Workflow

1. Pick next story from `stories/open/`.
2. Run kickoff scope check from story AC.
3. Implement only AC scope on story branch.
4. Run full quality gate (backend + frontend).
5. Run story review and close story after merge.

## Ownership Notes

- Conflict policy is server-authoritative with optimistic UI.
- Presence stream is intentionally lossy and throttled.
- Command history model powers undo/redo and should remain command-based for collaboration readiness.
