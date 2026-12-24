# Excaliannote - AI Coding Agent Instructions

## Quick Reference

**Run**: `mise run dev` | **Test**: `mise run test` | **Lint**: `mise run lint` | **Build**: `mise run build`

## Project Overview

A web app for annotating snapshots of web pages. Rust (Axum, SQLite) backend and plain TypeScript frontend. See `docs/architecture.md`.

---

## Story-Driven Workflow

All work is tracked in `stories/open/`. Before implementing anything:

1. Find the relevant story file in `stories/open/`.
2. Read its **Acceptance Criteria** section.
3. Only implement what is listed there. Do not add features, refactor unrelated code, or gold-plate.
4. If asked to do something not covered by the active story's AC, say so explicitly and stop.

## Sign-off Gate

Before marking any work complete, verify **every** acceptance criterion in the active story file is met.
- If an AC item cannot be verified by reading the code, flag it as ⚠️ UNTESTABLE — do not assume it is met.
- Build, lint and tests must pass before merging.
- When a story is finished, move it to `stories/done/` and update `docs/roadmap.md`.
