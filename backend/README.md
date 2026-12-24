# Backend

Rust web service (Axum + SQLite) that captures page snapshots and stores sessions with their annotations.

```bash
cargo run     # http://localhost:3000
cargo test
```

Configuration is read from environment variables or `.env`: database location, bind address, SingleFile image, capture timeout and size limit, and allowed CORS origins. Defaults are in `src/config.rs`.

See [docs/architecture.md](../docs/architecture.md) for the overall design.
