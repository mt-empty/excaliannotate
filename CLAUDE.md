# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

**Excaliannote** — a web app for annotating web page snapshots with highlights, drawings, and notes. Users submit a URL, the backend captures a self-contained HTML snapshot via SingleFile (Docker), and the frontend loads it in an iframe with an annotation layer on top.

## Commands

All tasks can be run via `mise`:

```bash
mise run dev        # backend + frontend concurrently
mise run backend    # cargo run
mise run frontend   # pnpm dev (http://localhost:5173)
mise run build      # cargo build + pnpm build
mise run test       # cargo test + pnpm test
mise run lint       # cargo clippy -D warnings + pnpm lint (eslint)
mise run fmt        # cargo fmt + prettier
```

Or directly:

```bash
# Backend
cd backend && cargo run
cd backend && cargo test
cd backend && cargo test <test_name>     # single test
cd backend && cargo clippy -- -D warnings

# Frontend
cd frontend && pnpm dev
cd frontend && pnpm test                 # vitest run (one-shot)
cd frontend && pnpm test:watch           # vitest watch
cd frontend && pnpm test <filename>      # single file
cd frontend && pnpm lint
```

## Environment

Backend reads from `.env` or environment:
- `DATABASE_URL` — defaults to `sqlite:////workspaces/annotator/backend/data/annotator.db` (set in `.mise.toml`)
- `BIND_ADDRESS` — default `0.0.0.0:3000`
- `SINGLEFILE_IMAGE` — Docker image for snapshot capture
- `SINGLEFILE_TIMEOUT_SECS`, `MAX_SNAPSHOT_SIZE_MB`
- `CORS_ALLOWED_ORIGINS` — comma-separated; if unset, allows all origins (dev only)

Frontend reads `VITE_API_BASE_URL` (default `http://localhost:3000`).

## Architecture

### Backend (`backend/src/`)

Axum + SQLite via sqlx. Modules:

- `main.rs` — router setup, CORS, middleware wiring
- `api/sessions.rs` — session CRUD + SSRF-guarded URL validation
- `api/realtime.rs` — WebSocket handler that bridges clients to `RealtimeHub`
- `realtime.rs` — `RealtimeHub` / `RoomState`: broadcast channel for edits (reliable), watch channel for presence (lossy by design); server-authoritative versioning with `opId` deduplication
- `singlefile.rs` — spawns `capsulecode/singlefile` Docker container to capture HTML snapshots
- `models.rs` — shared Rust types
- `error.rs` — unified `AppError` → HTTP response mapping

Single SQLite table: `sessions(id, original_url, html_snapshot, annotations_json, created_at)`.

### Frontend (`frontend/src/`)

React + TypeScript + Konva + Tailwind. Pages: `HomePage`, `AnnotatePage`. The annotation layer is split across three hooks that `AnnotatePage` composes:

- `useIframeAnnotator` — loads the HTML snapshot as a Blob URL into an `<iframe>`, injects a Konva `<canvas>` into the iframe's DOM, and resizes it to cover the full scrollable document via `ResizeObserver`
- `useHighlightTools` — captures text selections from the iframe's `contentDocument`, stores them as W3C-style `TextQuoteSelector` objects, and applies them via the CSS Custom Highlight API (`CSS.highlights`)
- `useDrawingTools` — manages Konva stage/layer for pen, rect, arrow, select, and erase tools

`AnnotatePage` owns the undo/redo stack (command objects with `undo`/`redo` callbacks), realtime WebSocket lifecycle, local draft autosave (`localStorage`), and draft recovery UI.

**Type safety**: API schemas are defined in `services/schemas.ts` using Zod. All TypeScript types are derived from those schemas — never define types manually for API shapes.

### Realtime Protocol

WebSocket at `/api/rooms/:id/ws`. Message types:
- Client → server: `edit` (with `op`, `annotationId`, `annotation`, `opId`, `baseVersion`), `resync-request`, `presence`
- Server → client: `edit` (version ack), `resync` (full state + version), `system/conflict` (authoritative annotations on stale `baseVersion`), `presence` (participant list)

### Annotation Data Model

Two annotation types (see `services/schemas.ts`):
- `highlight` — `{ type, id, color, text, selector: { exact, prefix, suffix, blockSelector } }`
- `drawing` — `{ type, canvas }` where `canvas` is Konva's `stage.toJSON()` — a single JSON blob for all shapes

### Development Workflow

Stories live in `stories/open/` (active) and `stories/done/` (merged). Each story defines Acceptance Criteria that scope the work. Branch naming: `story/NNN-short-name`. Only implement what is in the active story's AC.

Frontend tests use Vitest + Testing Library (`frontend/src/test/`). Backend tests use `cargo test`.
