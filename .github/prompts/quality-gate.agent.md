---
agent: 'agent'
description: 'Run all quality gate checks before merging a story branch. Build, lint, test, and hygiene.'
tools: ['runCommands', 'problems', 'search/codebase', 'search']
---

# Quality Gate Agent

Run every check below **in order**. Stop at the first failure and report it — do not continue past a failure.

## Checks

### 1. Backend Build
```
cd backend && cargo build
```
Must exit 0 with no errors.

### 2. Backend Lint
```
cd backend && cargo clippy -- -D warnings
```
Must exit 0. Zero warnings allowed.

### 3. Backend Tests
```
cd backend && cargo test
```
All tests must pass.

### 4. Frontend Install (if lockfile changed)
```
cd frontend && pnpm install --frozen-lockfile
```
Skip if `pnpm-lock.yaml` was not changed.

### 5. Frontend Build
```
cd frontend && pnpm build
```
Must exit 0 with no errors.

### 6. Frontend Lint
```
cd frontend && pnpm lint
```
Zero errors allowed.

### 7. Frontend Tests
```
cd frontend && pnpm test --run
```
All tests must pass.

### 8. TODO / FIXME hygiene
Search changed files for any `TODO` or `FIXME` that was **added** in this branch (not pre-existing).
If any are found, list them. They are not a hard blocker but must be acknowledged.

### 9. Story file sanity
- Confirm a story file exists in `stories/open/` for this work.
- Confirm its `status:` field is `in-progress`.

---

## Output Format

```
## Quality Gate Report

| Check | Status | Detail |
|-------|--------|--------|
| Backend build    | ✅/❌ | |
| Backend lint     | ✅/❌ | |
| Backend tests    | ✅/❌ | N passed, M failed |
| Frontend build   | ✅/❌ | |
| Frontend lint    | ✅/❌ | |
| Frontend tests   | ✅/❌ | N passed, M failed |
| TODO hygiene     | ✅/⚠️ | |
| Story file       | ✅/❌ | |

### Result: GATE PASSED ✅
```
or
```
### Result: GATE FAILED ❌
Reason: <first failing check and its output>
```
