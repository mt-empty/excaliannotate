# Project Status

## ✅ Current Delivery Snapshot (2026-04-30)

- **STORY-102** Tool state machine + ghost previews: implemented
- **STORY-103** Basic shape selection + delete: implemented
- **STORY-104** Command-based undo/redo semantics: implemented
- **STORY-109** Local draft autosave + recovery flow: implemented
- **STORY-111** Realtime room baseline (reliable edits + lossy presence): removed 2026-07-11 (superseded — see STORY-120)
- **STORY-112** Reconnect/resync + conflict policy: removed 2026-07-11 (superseded — see STORY-120)
- **STORY-113** Hook/component/E2E coverage expansion: implemented
- **STORY-114** Release readiness docs + performance budgets: implemented

---

## ✅ Phase 1 & 2: Backend Complete

### Phase 1: Backend Skeleton + SingleFile Integration (Completed)

### Phase 0: Architectural Decisions
- **Framework**: Axum (async Rust web framework)
- **Database**: SQLite with sqlx
- **SingleFile Image**: `capsulecode/singlefile:latest`
- **Config**: Environment variables via `dotenvy`
- **Documentation**: Created `docs/architecture.md`

### Phase 1: Backend Skeleton + SingleFile Integration

#### 1. Project Structure ✅
```
annotator/
├── backend/          # Rust backend (Axum server)
│   ├── src/
│   │   ├── main.rs          # HTTP server with health + test endpoints
│   │   └── singlefile.rs    # SingleFile Docker integration
│   ├── Cargo.toml
│   ├── Dockerfile
│   └── .env
├── frontend/         # Placeholder for React frontend
├── docs/
│   ├── architecture.md
│   ├── status.md
│   └── ROADMAP.md
├── docker-compose.yml
└── README.md
```

#### 2. Dependencies ✅
- axum 0.7
- tokio (async runtime)
- serde + serde_json
- sqlx 0.8 (SQLite support)
- dotenvy (environment config)
- uuid (session IDs)
- tracing + tracing-subscriber (logging)
- tower-http (CORS, tracing middleware)

#### 3. HTTP Server ✅
- **GET /health** - Health check endpoint returning `{"status":"ok"}`
- **GET /test-snapshot?url=<URL>** - Test endpoint for SingleFile integration
- Server runs on `0.0.0.0:3000` (configurable via `BIND_ADDRESS`)
- Structured logging with tracing

#### 4. SingleFile Integration ✅
- `SingleFileRunner` service that:
  - Spawns Docker container with `capsulecode/singlefile:latest`
  - Captures stdout as HTML snapshot
  - Applies size limits (50MB default)
  - Handles errors gracefully
  - Runs async via tokio blocking tasks
- **Verified working** with both simple (example.com - 988 bytes) and complex (wikipedia.org - 240KB) pages

#### 5. Docker Setup ✅
- Dockerfile for backend with Docker CLI installed
- docker-compose.yml with:
  - Backend service
  - Docker socket mount (`/var/run/docker.sock`)
  - Volume for SQLite database
  - Environment configuration

#### 6. Configuration ✅
Environment variables:
- `DATABASE_URL` - SQLite connection (default: `sqlite://data/annotator.db`)
- `BIND_ADDRESS` - Server address (default: `0.0.0.0:3000`)
- `SINGLEFILE_IMAGE` - Docker image (default: `capsulecode/singlefile:latest`)
- `SINGLEFILE_TIMEOUT_SECS` - Timeout (default: `30`)
- `MAX_SNAPSHOT_SIZE_MB` - Max size (default: `50`)
- `RUST_LOG` - Logging level

## 🎯 What Works Now

1. **Server starts and responds to health checks**
   ```bash
   curl http://localhost:3000/health
   # {"status":"ok"}
   ```

2. **SingleFile captures web pages**
   ```bash
   curl "http://localhost:3000/test-snapshot?url=https://example.com"
   # {"success":true,"html_length":988,"message":"Captured 988 bytes"}
   ```

3. **Docker integration is functional**
   - Backend can spawn SingleFile containers
   - HTML output is captured correctly
   - Timeouts and size limits are enforced

## 📋 Next Steps

**See [ROADMAP.md](ROADMAP.md) for detailed Phase 3+ planning:**
- Frontend annotation system (iframe, highlighting, drawing)
- Frontend refactoring (Zod, hooks, components)
- Testing and deployment

## 🧪 Testing

### Manual Tests Performed
```bash
# Health check
curl http://localhost:3000/health

# Simple page capture (example.com - 988 bytes)
curl "http://localhost:3000/test-snapshot?url=https://example.com"

# Complex page capture (wikipedia.org - 240KB)
curl "http://localhost:3000/test-snapshot?url=https://www.wikipedia.org"
```

All tests passing ✅

## 🏗️ Current State

The backend is **fully functional** for Phase 1:
- HTTP server running
- SingleFile integration working
- Docker setup complete
- Configuration management in place
- Logging and error handling implemented

**Backend API is production-ready for frontend integration!**

## ✅ Phase 2: Sessions + Database (Completed)

### Database Layer
- **SQLite Integration** ✅
  - Connection pool with sqlx
  - Automatic schema initialization on startup
  - Sessions table: id, original_url, html_snapshot, annotations_json, created_at
  - CRUD operations for sessions and annotations

### Core API Endpoints
1. **POST /api/sessions/from-url** ✅
   - URL validation with SSRF protection (blocks localhost, private IPs)
   - Captures snapshot via SingleFile
   - Generates UUID, stores in database
   - Returns session_id

2. **GET /api/sessions/:id** ✅
   - Retrieves session with snapshot and annotations
   - Proper 404 handling

3. **POST /api/sessions/:id/annotations** ✅
   - Saves annotations JSON
   - Returns success and share_url

### Testing Results

All endpoints tested and working:
- ✅ Session creation (example.com: 988 bytes)
- ✅ Session retrieval with annotations
- ✅ Annotation saving and persistence
- ✅ SSRF protection (blocks localhost/private IPs)
- ✅ Complex pages (wikipedia.org: 238KB)
- ✅ Error handling (404 for non-existent sessions)

**Ready to proceed with Phase 3: Frontend**

