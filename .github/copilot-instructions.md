# Excaliannote - AI Coding Agent Instructions

## Quick Reference

**Build**: `cargo build` | **Run**: `cargo run` | **Test**: `cargo test`
**Format**: `cargo fmt` | **Lint**: `cargo clippy -- -D warnings`

## Project Overview

A Rust application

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
- Use `@story-review` to produce a formal sign-off report.
- Use `@quality-gate` to verify build, lint, and tests pass before merging.

## Available Workflow Agents / Prompts

| Name | Purpose |
|------|---------|
| `story-kickoff` | Plan work for a story before writing code |
| `story-review` | Sign-off report: AC coverage + scope creep check |
| `quality-gate` | Build + lint + test gate before merging |
| `close-story` | Move story to done/, tick ROADMAP checkbox |
