# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

**Excaliannote** — a web app for annotating web page snapshots with highlights and drawings (notes are planned). Users submit a URL, the backend captures a self-contained HTML snapshot via SingleFile (Docker), and the frontend loads it in an iframe with annotation layers on top.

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
cd backend && cargo test -- --ignored    # capture tests, need Docker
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
- `CAPTURE_DIR`, `CAPTURE_VOLUME` — only needed when the backend runs in Docker; see `docker-compose.yml`
- `CORS_ALLOWED_ORIGINS` — comma-separated; if unset, allows all origins (dev only)

In development the browser only talks to Vite, which passes `/api` on to the backend. `API_PROXY_TARGET` changes where (default `http://127.0.0.1:3000`). Set `VITE_API_BASE_URL` only when the API is served from a different origin than the frontend.

## Architecture

Read `docs/architecture.md` first: it explains the capture-to-save flow, the saved format, and the known limits.

### Backend (`backend/src/`)

Axum + SQLite via sqlx. Modules:

- `main.rs` — router setup, CORS, middleware wiring
- `api/sessions.rs` — session endpoints, URL safety check, annotation validation
- `singlefile.rs` — runs the SingleFile Docker container to capture snapshots
- `egress.rs`, `capture-relay.mjs` — the capture container's only way to the internet; keep it on `--network none`
- `db.rs` — queries; creates the database if it is missing
- `models.rs` — shared types; `Annotation` mirrors the frontend's Zod schema
- `error.rs` — unified `AppError` → HTTP response mapping

The default `devtools` feature mounts a database browser and needs `ashurbanipal.toml` in the working directory. It has no login, so keep it outside the CORS layer. Production builds use `--no-default-features`.

Single SQLite table: `sessions(id, original_url, html_snapshot, annotations_json, created_at)`.

### Frontend (`frontend/src/`)

Plain TypeScript + Vite + Konva + Zod, with no UI framework. Pages in `pages/` are functions that render into an outlet and may return a cleanup function. Build elements with `h()` from `lib/dom.ts`.

- `pages/annotate.ts` — toolbar, saving, shortcuts; composes the modules below
- `annotate/snapshot.ts`, `highlights.ts`, `text-quote.ts`, `drawing.ts`, `history.ts`

Things that are easy to break:

- The snapshot iframe must stay `sandbox="allow-same-origin"` without `allow-scripts`. The Konva canvas therefore lives over the iframe, because browsers don't display a canvas inside it.
- jsdom has no canvas, layout or CSS highlights, so passing tests don't show that anything is visible. Check annotation changes in a real browser.
- Objects from the iframe belong to another window: `instanceof` checks against them fail.

**Type safety**: API schemas are defined in `services/schemas.ts` using Zod, and TypeScript types are derived from them. When the annotation format changes, update `backend/src/models.rs` too, and keep old sessions loading.

## Development Workflow

Stories live in `stories/open/` (active) and `stories/done/` (finished). Each story defines Acceptance Criteria that scope the work. Branch naming: `story/NNN-short-name`. Only implement what is in the active story's AC.

Frontend tests use Vitest (`frontend/src/test/`). Backend tests use `cargo test`.
