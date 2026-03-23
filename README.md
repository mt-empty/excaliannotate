# Blog Post Annotator

A web application for annotating blog posts and web pages with highlights, drawings, and notes.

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

## Environment Variables

See `.env.example` for configuration options.


# Blog page annotator

* Highlighting
* Note
* Drawing

# Features
* a question mark icon at the bottom right to show information about the website