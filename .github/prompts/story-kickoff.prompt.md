---
description: 'Start work on a story: validate the story quality, plan changes, raise questions, then confirm scope before implementing anything'
tools: ['search/codebase', 'search', 'usages']
---

# Story Kickoff

Story file: **${input:StoryFile}** (e.g. `STORY-001-redo-stack.md`)

## Phase 1 — Validate the Story

Read `stories/open/${input:StoryFile}` in full, then actively check for the following problems. Do not proceed to Phase 2 until each issue is resolved or explicitly waived by the user.

### 1.1 AC Quality Checks
For each Acceptance Criterion item, ask:
- Is it **testable**? A good AC can be verified by looking at code or running a test. Flag any AC that uses vague language like "works correctly", "feels right", "is fast", or "looks good" — these must be made specific.
- Is it **atomic**? If a single AC item describes two distinct behaviours, flag it for splitting.
- Is it **in scope**? If an AC item contradicts or overlaps the **Out of Scope** section, flag the conflict.

### 1.2 Dependency Check
Search the codebase for any file, function, API endpoint, or data structure that the ACs depend on. Flag any that:
- Do not exist yet and are not created by this story
- Exist but have a different interface than the AC implies

### 1.3 Ambiguity Check
Flag any AC item where the implementation could reasonably go two or more different ways. For each ambiguity, write a specific question to ask the user.

### 1.4 Completeness Check
Check that the story has:
- A non-empty `## Goal` section
- At least one `## Acceptance Criteria` checkbox item
- An `## Out of Scope` section (even if it just says "None")

---

**If any issues are found in Phase 1**, output them using the format below and STOP. Do not proceed to Phase 2.

```
## Story Validation Issues: <story id> — <title>

### Issues Found

| # | Type | AC / Section | Issue | Question for author |
|---|------|-------------|-------|---------------------|
| 1 | Vague AC | AC 2 | "saves correctly" is not testable | What specific observable behaviour defines a successful save? |
| 2 | Missing dependency | AC 3 | References `useRedoStack` hook which does not exist | Should this hook be created in this story, or does it exist elsewhere? |

Resolve these before I continue.
```

---

## Phase 2 — Plan the Implementation

Only proceed here after Phase 1 is clean (no unresolved issues).

1. Summarise the **Goal** and each **Acceptance Criterion** in plain language — one line each.

2. For each AC item, identify:
   - Which existing file(s) need to change
   - Roughly what the change involves (a sentence, not code)

3. List anything explicitly **Out of Scope**.

4. Output the plan below.

**Do NOT write any code yet.** Wait for the user to confirm the plan.

---

## Phase 2 Output Format

```
## Kickoff Plan: <story id> — <title>

### Goal
<one sentence>

### Acceptance Criteria Plan

| AC | Files to change | Approach |
|----|-----------------|----------|
| 1. <ac text> | src/foo.ts | <one line description> |

### Out of Scope
- <item>

### Open Questions
- <any remaining ambiguity not resolved in Phase 1 — or "None">

---
Ready to implement. Reply "go" to start, or clarify any open questions first.
```
