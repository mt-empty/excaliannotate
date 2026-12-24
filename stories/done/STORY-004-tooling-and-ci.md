---
id: STORY-004
title: Tooling and CI
status: done
---

## Goal
The same checks run locally and in CI, on the same tool versions, and dependencies stay up to date.

## Acceptance Criteria
- [x] No known vulnerabilities in the locked dependencies, and Dependabot watches the backend, frontend and workflows
- [x] Biome lints and formats the frontend, and `mise run fmt` works
- [x] CI runs mise tasks, with the tool versions from `.mise.toml`
- [x] CI runs the capture tests, and lints and tests the production build
- [x] One browser test opens a stored session and sees its snapshot
- [x] Workflow actions are pinned to commits and audited
- [x] New advisories fail a weekly check, and pull requests that change locked dependencies
- [x] A git hook rejects commit subjects that aren't Conventional Commits

## Out of Scope
- More browser tests: the UI is about to be redesigned.
- Releases and changelogs.
