# Roadmap

## Vision

Adopt an Excalidraw-quality interaction model for annotation: canvas-first, lightweight chrome, explicit tool state, instant error recovery, and high responsiveness under load.

## Product Principles (non-negotiable)

1. Canvas-first, chrome-last
2. Tool mode + object mode with explicit state
3. Progressive disclosure (details only when relevant)
4. Local-first confidence (autosave + resilient drafts)
5. Every user action is safely undoable
6. Performance and determinism are product features

## Current Baseline

- Backend sessions + persistence: complete
- Frontend iframe + drawing/highlight core: mostly complete
- Remaining gaps before Excalidraw-grade UX: viewport ergonomics, state machine hardening, redo, selection scalability, perf index/caching, collaboration architecture, E2E and hook/component test depth

---

## Phase A: Interaction Foundation

- [ ] STORY-101 - Viewport controller and gesture model
- [ ] STORY-102 - Tool state machine and ghost-preview commit flow
- [ ] STORY-103 - Selection model scalability (single, shift-toggle, lasso, lock/hide)
- [ ] STORY-104 - History safety net (redo + command semantics)

Exit criteria:
- Pan/zoom/spacebar-pan never interrupts creation flows
- Create/cancel/commit semantics are consistent across tools
- Undo/redo reliability is immediate and predictable

---

## Phase B: UI/UX Shell (Excalidraw-like information architecture)

- [ ] STORY-105 - Top toolbelt and bottom status strip
- [ ] STORY-106 - Contextual right inspector + collapsible left task/annotation sidebar

Exit criteria:
- Frequently-used controls are one-click visible
- Advanced controls appear only when needed
- User stays oriented (zoom %, fit/reset, save state, shortcut hint)

---

## Phase C: Renderer and Data Performance

- [ ] STORY-107 - Layered renderer and dirty-region redraw strategy
- [ ] STORY-108 - Spatial hit-test index + deterministic ordering and IDs

Exit criteria:
- Interaction remains smooth for large annotation sets
- Rendering and hit-testing are deterministic across clients

---

## Phase D: Local-First Persistence and Sync Readiness

- [ ] STORY-109 - Local draft autosave and recovery UX
- [ ] STORY-110 - Operation model for reliable remote sync (create/update/delete op schema)

Exit criteria:
- User confidence: work is recoverable after refresh/crash
- Operation schema is reusable by undo/redo and collaboration channels

---

## Phase E: Collaboration Architecture

- [ ] STORY-111 - Realtime room baseline (reliable edits + lossy presence)
- [ ] STORY-112 - Reconnect, resync, and conflict strategy (authoritative server + optimistic UI)

Exit criteria:
- Presence updates do not saturate network under poor connections
- Annotation edits are durable and converge correctly

---

## Phase F: Quality Gate and Release

- [ ] STORY-113 - Hook/component/E2E coverage for core workflows
- [ ] STORY-114 - Performance budgets, release docs, and rollout checklist

Exit criteria:
- Quality gate passes (build/lint/test)
- Core workflow is demonstrably stable end-to-end
- Docs reflect final architecture and operator workflow

---

## Out of Scope (for now)

- Copying Excalidraw branding, iconography, or trade dress
- Hand-drawn sketch aesthetic as default rendering style
- Full CRDT/offline merge complexity before baseline collaboration ships
- Browser-side E2E encrypted sharing until key-management requirements are defined

---

## Story Workflow

- Story planning: use [story-kickoff.prompt.md](../.github/prompts/story-kickoff.prompt.md)
- Story review/sign-off: use [story-review.agent.md](../.github/prompts/story-review.agent.md)
- Quality gate: use [quality-gate.agent.md](../.github/prompts/quality-gate.agent.md)
- Story closure: use [close-story.agent.md](../.github/prompts/close-story.agent.md)

All implementation must trace to a story in stories/open.
