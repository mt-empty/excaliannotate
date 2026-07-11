# Roadmap

## Vision

A lightweight, reliable, single-user web annotation tool: stable tool states, safe undo/redo, and local autosave.

## Product Principles (non-negotiable)

1. Canvas-first, chrome-last
2. Explicit tool state — no implicit mode changes
3. Every user action is safely undoable
4. Local-first confidence (autosave + resilient drafts)
5. Only build what solves a real problem

## Current Baseline

- Backend sessions + persistence: complete
- Frontend iframe + drawing/highlight core: mostly complete
- Remaining gaps: ghost previews, Esc-cancel, redo, basic object selection/delete, autosave, tests

---

## Phase A: Interaction Foundation

- [x] STORY-102 - Tool state machine, ghost previews, and Esc-cancel
- [ ] STORY-103 - Basic object selection and Delete key removal
- [ ] STORY-104 - Redo (Ctrl+Shift+Z) and command-based history

Exit criteria:
- Create/cancel/commit semantics are consistent across all tools
- Undo/redo is instant and reliable for both drawing and highlight operations

---

## Phase B: Local Persistence

- [ ] STORY-109 - Local draft autosave and recovery UX

Exit criteria:
- Work is recoverable after accidental refresh or crash

---

## Phase C: Collaboration — removed (2026-07-11)

Realtime WebSocket collaboration (STORY-111, STORY-112) was built and then
stripped back out to keep the app single-user-simple. The multi-device
edit-conflict scenario that motivated it is parked in
[STORY-120](../stories/open/STORY-120-multi-device-conflict-detection.md)
for future consideration without reintroducing a realtime transport.

---

## Phase D: Quality Gate and Release

- [ ] STORY-113 - Hook/component/E2E coverage for core workflows
- [ ] STORY-114 - Performance budgets, release docs, and rollout checklist

Exit criteria:
- Quality gate passes (build/lint/test)
- Core workflow is demonstrably stable end-to-end

---

## Phase G: UX Polish (Excalidraw-inspired)

- [x] STORY-115 - Viewport controls (zoom, reset, space-drag pan)
- [x] STORY-116 - Selected object quick actions (duplicate, z-order, nudge)

Exit criteria:
- Navigation and object-edit flow feels explicit and keyboard-friendly
- Quick-action flows are undoable and predictable

---

## Phase H: UI Visual Polish (Excalidraw-aligned Design)

- [ ] STORY-117 - Home page visual polish (hero, input styling, CTA refinement)
- [ ] STORY-118 - Loading page spinner and status messaging
- [ ] STORY-119 - Annotation page toolbar and UI polish

Exit criteria:
- Visual design is clean, minimalist, and aligned with Excalidraw aesthetic
- All pages are polished, accessible, and responsive
- UI feels professional and inviting to users

---

## Out of Scope

- Full inspector / left sidebar panels
- Layered renderer rewrites or spatial index structures (Konva handles these)
- Realtime/collaborative editing transport (removed — see Phase C note above and STORY-120)
- Operation schema / CRDT architecture ahead of actual collaboration need
- Full CRDT/offline merge complexity


---

## Story Workflow

- Story planning: use [story-kickoff.prompt.md](../.github/prompts/story-kickoff.prompt.md)
- Story review/sign-off: use [story-review.agent.md](../.github/prompts/story-review.agent.md)
- Quality gate: use [quality-gate.agent.md](../.github/prompts/quality-gate.agent.md)
- Story closure: use [close-story.agent.md](../.github/prompts/close-story.agent.md)

All implementation must trace to a story in stories/open.
