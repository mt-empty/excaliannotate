---
id: STORY-108
title: Spatial hit-test index and deterministic ordering
phase: C
status: open
spec:
branch: story/108-spatial-hit-test-and-determinism
---

## Goal
Scale selection/hit-testing and guarantee deterministic behavior across sessions/clients.

## Acceptance Criteria
- [ ] Hit-testing uses a spatial index instead of linear scanning for object lookup
- [ ] Annotation IDs are stable and deterministic for persisted objects
- [ ] Z-order/tie-break rules are explicit and consistently applied
- [ ] Re-loading the same session preserves object ordering and interaction behavior
- [ ] Benchmarks or profiling notes are recorded for 1k+ object interaction

## Out of Scope
- Distributed ordering reconciliation
- Randomized rendering styles

## Notes
- This story underpins both performance and collaboration consistency
