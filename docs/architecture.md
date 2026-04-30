# Architecture

## Technology Stack

### Backend
- **Framework**: Axum (async web framework built on tokio)
- **Database**: SQLite with `sqlx` (async SQL toolkit)
- **Config**: `dotenvy` for environment variable management
- **SingleFile**: `capsulecode/singlefile:latest` Docker image

### Frontend
- **Framework**: React + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **HTTP Client**: fetch API

### Infrastructure
- **Containerization**: Docker + Docker Compose
- **Development**: Docker-in-Docker access for SingleFile integration

## Deployment Model

Single docker-compose setup:
- Backend service (Rust binary)
- Mounts Docker socket to call SingleFile containers
- SQLite database as mounted volume
- Frontend served statically by backend (production) or Vite dev server (development)

## Environment Configuration

Backend uses environment variables:
- `DATABASE_URL` - SQLite connection string (default: `sqlite://data/annotator.db`)
- `BIND_ADDRESS` - Server bind address (default: `0.0.0.0:3000`)
- `SINGLEFILE_IMAGE` - Docker image for SingleFile (default: `capsulecode/singlefile:latest`)
- `SINGLEFILE_TIMEOUT_SECS` - Timeout for SingleFile operations (default: `30`)
- `MAX_SNAPSHOT_SIZE_MB` - Max HTML snapshot size (default: `50`)

## API Endpoints

### Core Endpoints
- `GET /health` - Health check
- `POST /api/sessions/from-url` - Create session from URL
- `GET /api/sessions/:id` - Retrieve session with snapshot and annotations
- `POST /api/sessions/:id/annotations` - Save annotations
- `GET /api/rooms/:id/ws` - Realtime room websocket (edits + presence)

## Realtime Consistency Policy

- **Server authoritative + optimistic UI**: clients apply local changes immediately, but websocket edit ops include `baseVersion` and the server validates them against the room version.
- **Conflict handling**: stale `baseVersion` operations are rejected with a `system/conflict` message containing authoritative annotations and the latest server version.
- **Reconnect/resync**: clients send `resync-request` after reconnect, server responds with `resync` payload (`version` + full annotations) without requiring a page reload.
- **Duplicate/out-of-order safety**: server tracks recent `opId` values and ignores duplicates; stale operations are rejected before mutation.
- **Presence is lossy by design**: presence snapshots are sent via watch channel so slow clients only receive latest state and never backlog cursor updates.

## Database Schema

```sql
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  original_url TEXT NOT NULL,
  html_snapshot TEXT NOT NULL,
  annotations_json TEXT NOT NULL DEFAULT '[]',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

## Security Considerations

- SSRF protection: URL validation blocks private IP ranges, localhost, metadata endpoints
- Docker isolation: SingleFile runs in isolated container
- Rate limiting: Per-IP limits on session creation (future)
- Size limits: Max snapshot size to prevent storage abuse
