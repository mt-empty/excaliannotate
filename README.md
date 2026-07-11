# Excaliannote

A web application for annotating blog posts and web pages with highlights, drawings, and notes.


Reading todo
https://plus.excalidraw.com/blog/one-year-of-excalidraw?utm_source=chatgpt.com


## Architecture

See [docs/architecture.md](docs/architecture.md) for detailed technical decisions.

**Stack:**
- Backend: Rust + Axum + SQLite
- Frontend: React + TypeScript + Tailwind CSS
- Snapshot Engine: SingleFile (Docker)

## Project Structure

```
annotator/
├── backend/          # Rust backend (Axum server)
├── frontend/         # React frontend (Vite)
├── docs/            # Documentation
└── docker-compose.yml
```

## Quick Start

```bash
# Start the application
docker compose up

# Backend will be available at http://localhost:3000
# Frontend will be available at http://localhost:5173
```

## Development

### Backend
```bash
cd backend
cargo build
cargo run
```

### Frontend
```bash
cd frontend
pnpm install
pnpm run dev
```

## How It Works

1. User submits a URL
2. Backend calls SingleFile (running in Docker) to create a self-contained HTML snapshot
3. Snapshot is stored in SQLite with a unique session ID
4. Frontend loads the snapshot and provides annotation tools
5. Annotations are saved alongside the snapshot
6. Shareable link allows viewing annotated snapshots

## Final UX Architecture

- **Tool modes**: `read`, `select`, `highlight`, `pen`, `rect`, `arrow`, `erase`
- **History model**: command-based undo/redo (`Ctrl+Z`, `Ctrl+Shift+Z`) across highlight and drawing actions
- **Local-first safety**: autosaved local drafts with recovery options (keep-local, keep-server, discard)
- **Realtime baseline**: websocket room transport with reliable edit ops and lossy presence updates
- **Conflict strategy**: server-authoritative versioning with optimistic UI and reconnect resync

See docs for details:
- [Architecture](docs/architecture.md)
- [Performance Budget](docs/performance-budget.md)
- [Release Checklist](docs/release-checklist.md)
- [Maintenance Handoff](docs/maintenance-handoff.md)

## Environment Variables

See `.env.example` for configuration options.

---

## Contributing

### Workflow Overview

All work is tracked via story files in `stories/`. Every feature or fix has a story before any code is written.

```
stories/
  open/    ← active backlog
  done/    ← merged and closed stories (git changelog)
```

### Step-by-step

1. **Pick a story** from `stories/open/`
2. **Plan before coding** — run the `@story-kickoff` Copilot prompt:
   ```
   @story-kickoff STORY-NNN-name.md
   ```
   This reads the acceptance criteria, maps the files to change, and waits for your confirmation before writing any code.

3. **Create a branch**
   ```bash
   git checkout -b story/NNN-short-name
   ```

4. **Implement** — Copilot is scoped to only what is in the story's Acceptance Criteria. If it tries to do more, push back.

5. **Quality gate** — before opening a PR, run:
   ```
   @quality-gate
   ```
   This runs build, lint, and tests for both backend and frontend and reports pass/fail.

6. **Sign-off** — run the review agent:
   ```
   @story-review
   ```
   Produces a table of every AC item with PASS / FAIL / UNTESTABLE. The PR must be READY TO MERGE before it is opened.

7. **Open the PR** — copy the Acceptance Criteria into the PR description.

8. **After merge** — close the story:
   ```
   @close-story STORY-NNN-name.md
   ```
   This moves the file to `stories/done/`, ticks the checkbox in `docs/ROADMAP.md`, and updates `docs/status.md`.

### Available Copilot Agents

| Prompt | Type | Purpose |
|--------|------|---------|
| `@story-kickoff` | prompt | Plan work, map files, confirm scope before coding |
| `@story-review` | agent | AC coverage table + scope creep check — READY or BLOCKED |
| `@quality-gate` | agent | Build + lint + test gate |
| `@close-story` | agent | Move story to done/, tick ROADMAP checkbox |

### Coding Guardrails

- Copilot instructions in [`.github/copilot-instructions.md`](.github/copilot-instructions.md) enforce story-driven scope.
- Language-specific rules in `.github/instructions/` apply automatically to matching file types.
- Only implement what is in the active story's Acceptance Criteria. No gold-plating.

### Current Backlog

See `stories/open/` for active stories and [`docs/ROADMAP.md`](docs/ROADMAP.md) for the phase overview.