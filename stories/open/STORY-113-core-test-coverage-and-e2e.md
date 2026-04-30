---
id: STORY-113
title: Core hook/component coverage and end-to-end workflow test
phase: F
status: open
spec:
branch: story/113-core-test-coverage-and-e2e
---

## Goal
Lock core UX quality with unit tests for interaction primitives and a full happy-path E2E flow.

## Acceptance Criteria
- [ ] Hook tests cover tool-state (`useDrawingTools`) and highlight (`useHighlightTools`) edge cases
- [ ] Component tests cover the toolbar's mode-switching and save-status interactions
- [ ] E2E test covers load, annotate (draw + highlight), save, reload, and verify persistence
- [ ] Tests run successfully through project quality gate scripts
- [ ] No existing frontend tests regress

## Out of Scope
- Exhaustive visual regression snapshots for all tool combinations
- Load-testing at collaboration scale

## Notes
- Align this story with quality-gate agent expectations and scripts
