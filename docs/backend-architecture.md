# Backend Architecture

## Overview

The backend is a Rust web server (`excaliannotate-backend`) built on **Axum** with **Tokio** as the async runtime. Its primary responsibilities are:

1. **Session management** — capture a self-contained HTML snapshot of any external URL and persist it alongside user annotations.
2. **Real-time collaboration** — provide a WebSocket hub so multiple clients can co-annotate the same room in real time.
3. **Configuration & security** — load settings from environment variables, enforce SSRF protection on user-submitted URLs, and apply a configurable CORS policy.

---

## Module Map

| Module | File | Responsibility |
|---|---|---|
| `main` | `src/main.rs` | Bootstrap: config, DB, CORS, router, server |
| `config` | `src/config.rs` | Typed env-var config with defaults |
| `db` | `src/db.rs` | SQLite pool, schema init, CRUD helpers |
| `models` | `src/models.rs` | Shared request/response/entity structs |
| `error` | `src/error.rs` | `AppError` enum + Axum `IntoResponse` mapping |
| `singlefile` | `src/singlefile.rs` | Docker-based webpage snapshotting |
| `realtime` | `src/realtime.rs` | In-process WebSocket broadcast hub |
| `api::health` | `src/api/health.rs` | `GET /health` liveness check |
| `api::sessions` | `src/api/sessions.rs` | Session CRUD HTTP handlers + URL validation |
| `api::realtime` | `src/api/realtime.rs` | WebSocket upgrade + per-client message loop |

---

## HTTP API

| Method | Path | Handler | Description |
|---|---|---|---|
| `GET` | `/health` | `health_handler` | Liveness probe |
| `GET` | `/test-snapshot` | `test_snapshot_handler` | Dev tool — captures a snapshot without persisting |
| `POST` | `/api/sessions/from-url` | `create_session_handler` | Create a new annotatable session |
| `GET` | `/api/sessions/:id` | `get_session_handler` | Fetch session snapshot + annotations |
| `POST` | `/api/sessions/:id/annotations` | `save_annotations_handler` | Persist updated annotations |
| `GET` | `/api/rooms/:id/ws` | `room_ws_handler` | Upgrade to WebSocket for real-time collaboration |

All routes pass through the `timing_middleware` which logs method, path, status and latency on every request.

---

## Component Interaction Diagram

```mermaid
flowchart TD
    Client["Browser / Frontend"]

    subgraph HTTP["HTTP Layer (Axum Router)"]
        MW["timing_middleware\n(log latency)"]
        CORS["CorsLayer\n(origin allowlist or Any)"]
        HealthH["GET /health"]
        SessionsH["POST /api/sessions/from-url\nGET  /api/sessions/:id\nPOST /api/sessions/:id/annotations"]
        WsH["GET /api/rooms/:id/ws"]
        TestH["GET /test-snapshot (dev)"]
    end

    subgraph Services["Application Services"]
        SFR["SingleFileRunner\n(Docker wrapper)"]
        RTHub["RealtimeHub\n(in-process)"]
    end

    subgraph Data["Data Layer"]
        DB["SQLite\n(sqlx pool, max 5 conns)"]
    end

    subgraph External["External"]
        Docker["Docker daemon\ncapsulecode/singlefile"]
        Web["Public Internet\n(target URL)"]
    end

    Client -->|REST| MW
    Client -->|WS upgrade| MW
    MW --> CORS
    CORS --> HealthH
    CORS --> SessionsH
    CORS --> WsH
    CORS --> TestH

    SessionsH -->|"validate_url()\nSSRF guard"| SFR
    TestH -->|"validate_url()"| SFR
    SFR -->|"docker run --rm"| Docker
    Docker -->|fetch| Web
    Docker -->|HTML stdout| SFR
    SFR -->|html_snapshot| SessionsH

    SessionsH -->|"create / get / update"| DB
    WsH -->|"hub.room()"| RTHub

    subgraph RealtimeRoom["RoomState (per room)"]
        BroadcastCh["broadcast::Sender<Value>\n(edit events, cap 512)"]
        WatchCh["watch::Sender<Value>\n(presence snapshot)"]
        Consistency["RoomConsistency\n(version counter,\nannotations map,\nseen_op_ids dedup)"]
    end

    RTHub -->|"lazy-create"| RealtimeRoom
    WsH -->|"apply_edit / join / leave / snapshot"| RealtimeRoom
```

---

## Startup Sequence

```mermaid
sequenceDiagram
    participant OS as OS / Container
    participant Main as main()
    participant Config as Config::from_env()
    participant DB as db::create_pool / init_database
    participant Hub as RealtimeHub::new()
    participant SFR as SingleFileRunner::new()
    participant Axum as axum::serve()

    OS->>Main: process start
    Main->>Main: init tracing subscriber
    Main->>Main: dotenvy::dotenv()
    Main->>Config: load env vars
    Config-->>Main: Config { bind_address, database_url, ... }
    Main->>DB: create SQLite pool (max 5)
    DB-->>Main: SqlitePool
    Main->>DB: CREATE TABLE IF NOT EXISTS sessions
    Main->>Hub: Arc<RealtimeHub>
    Main->>SFR: Arc<SingleFileRunner>
    Main->>Axum: bind TCP + serve router
    Axum-->>OS: listening on BIND_ADDRESS (default 0.0.0.0:3000)
```

---

## Session Lifecycle

```mermaid
sequenceDiagram
    participant C as Client
    participant H as sessions handler
    participant V as validate_url()
    participant SF as SingleFileRunner
    participant D as Docker (singlefile image)
    participant DB as SQLite

    C->>H: POST /api/sessions/from-url { url }
    H->>V: validate scheme + block private IPs
    V-->>H: Ok / Err(InvalidUrl → 400)
    H->>SF: capture_snapshot(url)
    SF->>D: docker run --rm --network host <image> <url>
    D-->>SF: HTML on stdout (timeout: 30 s, max: 50 MB)
    SF-->>H: Ok(html) / Err → 500
    H->>DB: INSERT INTO sessions (id, url, html_snapshot, '[]')
    DB-->>H: Ok
    H-->>C: 201 { session_id }

    C->>H: GET /api/sessions/:id
    H->>DB: SELECT … WHERE id = ?
    DB-->>H: Session row
    H-->>C: 200 { session_id, original_url, html_snapshot, annotations, created_at }

    C->>H: POST /api/sessions/:id/annotations { annotations }
    H->>DB: UPDATE sessions SET annotations_json = ? WHERE id = ?
    DB-->>H: rows_affected
    H-->>C: 200 { ok: true }
```

---

## Real-time Collaboration (WebSocket)

```mermaid
sequenceDiagram
    participant C1 as Client A
    participant C2 as Client B
    participant WS as api::realtime handler
    participant Room as RoomState
    participant BC as broadcast channel
    participant WC as watch channel

    C1->>WS: GET /api/rooms/:id/ws (upgrade)
    WS->>Room: hub.room(id) — lazy-create
    WS->>Room: room.join(client_id)
    WS-->>C1: { type: system, event: connected, clientId, roomId }
    WS-->>C1: { type: resync, version, annotations[] }

    C2->>WS: GET /api/rooms/:id/ws (upgrade)
    WS->>Room: room.join(client_id_B)
    WS-->>C2: { type: system, event: connected ... }
    WS-->>C2: { type: resync, version, annotations[] }
    WC-->>C1: presence update (both participants)

    C1->>WS: { type: edit, op: create, annotationId, annotation, baseVersion, opId }
    WS->>Room: apply_edit(client_id, payload)
    Note over Room: dedup by opId<br/>conflict check on baseVersion<br/>version++
    Room-->>WS: ack payload
    WS->>BC: broadcast to all subscribers
    BC-->>C2: edit event
    BC-->>C1: echo (own edit confirmed)

    C1->>WS: disconnect
    WS->>Room: room.leave(client_id)
    WC-->>C2: presence update (C1 removed)
```

### Consistency model

`RoomConsistency` inside each `RoomState` maintains:

- **`version: u64`** — monotonically increasing counter, incremented on each accepted mutation.
- **`annotations: HashMap<String, Value>`** — authoritative in-memory state keyed by `annotationId`.
- **`seen_op_ids: HashSet<String>` + `seen_op_order: VecDeque<String>`** — sliding window dedup (capped at 2 048 entries) to reject replayed operations.

On each `edit` message the server checks:
1. **Op type** must be `create`, `update`, or `delete`.
2. **`annotationId`** must be present.
3. **`opId`** must not be in `seen_op_ids` (duplicate rejection).
4. If **`baseVersion`** is supplied it must equal `consistency.version`; otherwise the server returns a `conflict` event with the full authoritative annotation set so the client can rebase.

---

## Configuration Reference

All values are read from environment variables (or `.env` via `dotenvy`).

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite://data/excaliannotate.db` | SQLite file path |
| `BIND_ADDRESS` | `0.0.0.0:3000` | TCP address to listen on |
| `SINGLEFILE_IMAGE` | `capsulecode/singlefile:latest` | Docker image for snapshotting |
| `SINGLEFILE_TIMEOUT_SECS` | `30` | Max seconds per Docker snapshot run |
| `MAX_SNAPSHOT_SIZE_MB` | `50` | Max HTML size accepted from Docker |
| `CORS_ALLOWED_ORIGINS` | _(unset — allow any)_ | Comma-separated origin allowlist |

---

## Error Handling

`AppError` is an enum with variants mapped to HTTP status codes:

| Variant | HTTP Status | Notes |
|---|---|---|
| `InvalidUrl` | 400 | SSRF guard rejections; bad URL format |
| `NotFound` | 404 | Session ID not in DB |
| `Database` | 500 | sqlx errors (message hidden from client) |
| `SnapshotCapture` | 500 | Docker / singlefile failures (hidden) |
| `Internal` | 500 | Catch-all (hidden) |

Sensitive error details are logged server-side via `tracing` but are never echoed to the HTTP client.

---

## Security Notes

- **SSRF protection**: `validate_url()` in `api/sessions.rs` blocks `localhost`, `127.x`, `0.0.0.0`, `192.168.x`, `10.x`, `172.16–31.x`, `169.254.x`, and IPv6 private ranges before handing a URL to the Docker runner.
- **CORS**: Defaults to `allow-any` for development; set `CORS_ALLOWED_ORIGINS` to a comma-separated list in production.
- **SQL injection**: All queries use `sqlx` parameterised bindings — no string interpolation into SQL.
- **Snapshot size limit**: The `MAX_SNAPSHOT_SIZE_MB` cap prevents memory exhaustion from very large pages.
- **Docker isolation**: The snapshot sub-process runs in a throw-away container (`--rm`) with `--network host`; it cannot access the host file system.
