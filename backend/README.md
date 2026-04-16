# Excaliannote Backend

Rust backend service for the Excaliannote application. Provides REST API for capturing web page snapshots and managing annotations.

## Contributing

See the [root README](../README.md#contributing) for the full story-driven workflow.

Short version for backend work:
1. Pick a story from `stories/open/` and run `@story-kickoff`.
2. Branch, implement, then run `@quality-gate` (runs `cargo build`, `cargo clippy -- -D warnings`, `cargo test`).
3. Run `@story-review` to verify AC coverage before opening a PR.

## Tech Stack

- **Framework**: [Axum](https://github.com/tokio-rs/axum) 0.7 - Ergonomic async web framework
- **Runtime**: [Tokio](https://tokio.rs/) - Async runtime
- **Database**: SQLite via [sqlx](https://github.com/launchbadge/sqlx) - Async SQL toolkit
- **Snapshot Engine**: [SingleFile](https://github.com/gildas-lormeau/SingleFile) via Docker
- **Logging**: [tracing](https://github.com/tokio-rs/tracing) - Structured logging
- **Config**: [dotenvy](https://github.com/allan2/dotenvy) - .env file support

## Project Structure

```
backend/
├── src/
│   ├── main.rs          # Application entry point, HTTP server
│   ├── api/             # API route handlers [TODO]
│   ├── models.rs        # Data models and DTOs
│   ├── db.rs            # Database operations
│   ├── singlefile.rs    # SingleFile Docker integration
│   ├── config.rs        # Configuration management
│   └── error.rs         # Error types and handling
├── tests/               # Integration tests [TODO]
├── migrations/          # SQL migrations [TODO]
├── Cargo.toml           # Dependencies and metadata
├── Dockerfile           # Container definition
└── .env                 # Local environment config (gitignored)
```

## Getting Started

### Prerequisites

- Rust 1.75+ ([rustup](https://rustup.rs/))
- Docker (for SingleFile integration)
- SQLite 3.x

### Local Development

1. **Clone and navigate to backend**
   ```bash
   cd backend
   ```

2. **Create environment file**
   ```bash
   cp ../.env.example .env
   # Edit .env with your configuration
   ```

3. **Create data directory**
   ```bash
   mkdir -p data
   ```

4. **Pull SingleFile Docker image**
   ```bash
   docker pull capsulecode/singlefile:latest
   ```

5. **Build and run**
   ```bash
   cargo build
   cargo run
   ```

   Server starts on `http://localhost:3000` (configurable via `BIND_ADDRESS`)

### Docker Development

```bash
# Build image
docker build -t excaliannotate-backend .

# Run container
docker run -p 3000:3000 \
  -v $(pwd)/data:/app/data \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -e DATABASE_URL=sqlite:///app/data/annotator.db \
  excaliannotate-backend
```

### Docker Compose (Recommended)

From project root:
```bash
docker compose up backend
```

## Environment Configuration

Create a `.env` file in the backend directory:

```env
# Database
DATABASE_URL=sqlite://data/annotator.db

# Server
BIND_ADDRESS=0.0.0.0:3000

# SingleFile Docker integration
SINGLEFILE_IMAGE=capsulecode/singlefile:latest
SINGLEFILE_TIMEOUT_SECS=30
MAX_SNAPSHOT_SIZE_MB=50

# Logging
RUST_LOG=excaliannote_backend=debug,tower_http=debug
```

### Configuration Options

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `sqlite://data/annotator.db` | SQLite database path |
| `BIND_ADDRESS` | `0.0.0.0:3000` | Server bind address |
| `SINGLEFILE_IMAGE` | `capsulecode/singlefile:latest` | Docker image for SingleFile |
| `SINGLEFILE_TIMEOUT_SECS` | `30` | Timeout for snapshot operations |
| `MAX_SNAPSHOT_SIZE_MB` | `50` | Maximum HTML snapshot size |
| `RUST_LOG` | `info` | Logging level (trace, debug, info, warn, error) |

## API Endpoints

### Health Check
```http
GET /health
```

**Response:**
```json
{
  "status": "ok"
}
```

### Test Snapshot (Development Only)
```http
GET /test-snapshot?url=<URL>
```

Captures a web page snapshot for testing SingleFile integration.

**Query Parameters:**
- `url` (required) - URL to capture

**Response:**
```json
{
  "success": true,
  "html_length": 12345,
  "message": "Captured 12345 bytes"
}
```

### Session Management [TODO - Phase 2]

#### Create Session from URL
```http
POST /api/sessions/from-url
Content-Type: application/json

{
  "url": "https://example.com/blog-post"
}
```

**Response:**
```json
{
  "session_id": "abc123"
}
```

#### Get Session
```http
GET /api/sessions/:id
```

**Response:**
```json
{
  "session_id": "abc123",
  "original_url": "https://example.com/blog-post",
  "html_snapshot": "<!doctype html>...",
  "annotations": [],
  "created_at": "2025-12-19T14:00:00Z"
}
```

#### Save Annotations
```http
POST /api/sessions/:id/annotations
Content-Type: application/json

{
  "annotations": [
    {
      "id": "ann1",
      "type": "highlight",
      "content": "..."
    }
  ]
}
```

**Response:**
```json
{
  "ok": true,
  "share_url": "https://yourapp.com/s/abc123"
}
```

## Development

### Building

```bash
# Debug build
cargo build

# Release build (optimized)
cargo build --release

# Check without building
cargo check
```

### Running

```bash
# Run with default logging
cargo run

# Run with debug logging
RUST_LOG=debug cargo run

# Run release build
cargo run --release
```

### Testing

```bash
# Run all tests
cargo test

# Run tests with output
cargo test -- --nocapture

# Run specific test
cargo test test_name

# Run with logging
RUST_LOG=debug cargo test -- --nocapture
```

### Code Quality

```bash
# Format code
cargo fmt

# Check formatting
cargo fmt -- --check

# Lint code
cargo clippy

# Lint with warnings as errors
cargo clippy -- -D warnings
```

### Development Workflow

1. **Make changes** to source files
2. **Run `cargo check`** for quick feedback
3. **Run `cargo clippy`** to catch common issues
4. **Run `cargo test`** to verify functionality
5. **Run `cargo fmt`** before committing

## Architecture

### Module Organization

```
src/
├── main.rs           # App initialization, routing, server startup
├── api/              # HTTP handlers (Axum routes)
├── models.rs         # Domain models, DTOs
├── db.rs             # Database operations (SQLx queries)
├── singlefile.rs     # External service integration
├── config.rs         # Configuration loading
└── error.rs          # Error types, conversions
```

### Request Flow

```
HTTP Request
    ↓
Axum Router (main.rs)
    ↓
Route Handler (api/)
    ↓
Business Logic / Service
    ↓
Database (db.rs) or External Service (singlefile.rs)
    ↓
Response
```

### Error Handling

- Custom `AppError` type implements `IntoResponse`
- Automatic conversion from `sqlx::Error`, `SingleFileError`
- HTTP status codes mapped to error types:
  - `400 Bad Request` - Invalid input (URL validation)
  - `404 Not Found` - Resource not found
  - `500 Internal Server Error` - Database, snapshot capture

### Database

- **SQLite** for simplicity and portability
- **Schema initialization** on startup
- **Connection pool** via sqlx (max 5 connections)
- **Async queries** throughout

### SingleFile Integration

- Runs SingleFile in isolated Docker container
- Captures stdout as HTML snapshot
- Enforces timeout and size limits
- Async execution via tokio blocking tasks

## Deployment

### Production Build

```bash
cargo build --release
```

Binary will be in `target/release/excaliannotate-backend`

### Docker Production

```dockerfile
# Multi-stage build for minimal image size
FROM rust:1.83-bookworm as builder
# ... build stage ...

FROM debian:bookworm-slim
# ... runtime with Docker CLI ...
```

Build and run:
```bash
docker build -t excaliannotate-backend:latest .
docker run -p 3000:3000 excaliannotate-backend:latest
```

### Environment Variables

Set these in production:
- `DATABASE_URL` - Persistent database location
- `BIND_ADDRESS` - Public interface binding
- `RUST_LOG` - Set to `info` or `warn` for production
- `SINGLEFILE_TIMEOUT_SECS` - Adjust based on expected page complexity

### Security Considerations

1. **SSRF Protection** [TODO]:
   - Validate URLs before capture
   - Block private IP ranges
   - Block metadata endpoints

2. **Rate Limiting** [TODO]:
   - Per-IP request limits
   - Session creation limits

3. **Input Validation**:
   - URL format validation
   - Snapshot size limits
   - JSON structure validation

4. **Docker Socket Access**:
   - Required for SingleFile integration
   - Container runs with necessary permissions
   - Isolated network for spawned containers

## Troubleshooting

### Server won't start

**Error:** `Address already in use`
- Another process is using port 3000
- Kill the process: `fuser -k 3000/tcp` (Linux) or `lsof -ti:3000 | xargs kill` (macOS)
- Or change `BIND_ADDRESS` in `.env`

**Error:** `Failed to connect to database`
- Check `DATABASE_URL` in `.env`
- Ensure `data/` directory exists
- Check file permissions

### SingleFile integration fails

**Error:** `Docker command failed`
- Ensure Docker daemon is running: `docker ps`
- Pull the image: `docker pull capsulecode/singlefile:latest`
- Check Docker socket access: `ls -l /var/run/docker.sock`

**Error:** `Snapshot capture timeout`
- Increase `SINGLEFILE_TIMEOUT_SECS` in `.env`
- Check network connectivity
- Try a simpler URL first

### Database issues

**Error:** `Database is locked`
- Multiple processes accessing the same SQLite file
- Increase connection pool timeout
- Or use Postgres for concurrent access

## Contributing

### Adding New Features

1. **New API Endpoint**:
   - Add handler in `src/api/`
   - Register route in `main.rs`
   - Add tests in `tests/`

2. **New Database Table**:
   - Add migration in `migrations/`
   - Update models in `src/models.rs`
   - Add queries in `src/db.rs`

3. **New External Service**:
   - Create module in `src/`
   - Define error types
   - Add configuration options

### Code Style

- Follow Rust standard style (enforced by `rustfmt`)
- Use `clippy` suggestions
- Document public APIs with `///` comments
- Write tests for new functionality

## License

[Your License Here]

## Support

- Issues: [GitHub Issues](https://github.com/yourusername/annotator/issues)
- Documentation: [docs/](../docs/)
