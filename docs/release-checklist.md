# Release Checklist

## Pre-Release Validation

- [ ] Confirm target branch is up to date with approved story branches.
- [ ] Verify all stories in release scope are marked done in roadmap/status docs.
- [ ] Run backend quality gate:
  - [ ] `cargo build`
  - [ ] `cargo test`
  - [ ] `cargo clippy -- -D warnings`
- [ ] Run frontend quality gate:
  - [ ] `pnpm build`
  - [ ] `pnpm lint`
  - [ ] `pnpm test --run`
- [ ] Validate realtime websocket endpoint manually (`/api/rooms/:id/ws`).
- [ ] Validate local draft recovery flow manually (keep-local / keep-server / discard).

## Deployment Verification

- [ ] Build and start stack with `docker compose up --build`.
- [ ] Health endpoint returns OK (`GET /health`).
- [ ] Create session from URL succeeds.
- [ ] Save and reload annotations succeeds.
- [ ] Realtime presence indicator updates with two concurrent clients.
- [ ] Simulated reconnect resyncs without page refresh.

## Post-Deploy Smoke Test

- [ ] Create a new session and annotate with draw + highlight.
- [ ] Use undo/redo and verify expected behavior.
- [ ] Save, refresh, verify persistence.
- [ ] Verify no critical errors in backend logs.

## Rollback Plan

- [ ] Keep previous backend image tag available.
- [ ] Keep previous frontend artifact/build available.
- [ ] If release fails smoke test, redeploy previous known-good tags.
- [ ] Restore DB backup if schema/data issue is detected.
