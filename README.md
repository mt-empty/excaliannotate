# Excaliannote

Annotate web pages with highlights and drawings. Notes are planned.

Submit a URL and the backend captures a self-contained snapshot of the page. You then mark it up in the browser and come back to it later from its link.

## Stack

- Backend: Rust, Axum, SQLite
- Frontend: TypeScript, Vite (no UI framework)
- Snapshots: SingleFile, run in Docker

## Getting started

```bash
mise run dev     # backend + frontend
mise run check   # formatting, lint, tests and build
mise run fmt
```

The frontend is at http://localhost:5173 and the API at http://localhost:3000. Capturing pages needs Docker. `docker compose up` runs the backend on its own.

Outside the devcontainer, run `git config core.hooksPath .githooks` once to check commit messages.

## More

- [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmap.md)
- Work is planned as short stories in `stories/` (`open/` and `done/`).
