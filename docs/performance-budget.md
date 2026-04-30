# Performance Budget

## Targets

These budgets define acceptable latency for key annotation interactions in normal desktop conditions.

| Interaction | Budget | Notes |
| --- | --- | --- |
| Initial annotate page interactive | <= 2000 ms | Time from route load to toolbar usable |
| Tool switch latency (read/select/pen/highlight/erase) | <= 100 ms | Includes pointer-mode swap |
| Undo/redo command application | <= 120 ms | Single command apply and UI status update |
| Local draft autosave write | <= 50 ms | Serialize + localStorage write |
| Realtime presence update cadence | 80-150 ms | Lossy and throttled by design |
| Reconnect resync payload apply | <= 500 ms for ~1200 anns | Full authoritative state apply without reload |

## Measured Baseline (2026-04-30)

Measured in the dev container environment using synthetic large-scene payloads and current quality-gate build outputs.

| Scenario | Result | Budget Status |
| --- | --- | --- |
| 1201 annotation payload JSON stringify | 0.90 ms | PASS |
| 1201 annotation payload JSON parse | 1.11 ms | PASS |
| Synthetic payload size | 225,473 bytes | PASS |
| Frontend production build artifact (main JS) | ~505 KB gzip 154 KB | WATCH |

## Large-Scene Scenario Definition

Representative large scene used for baseline:
- 1200 highlight annotations
- 1 drawing annotation containing ~400 line primitives
- Total persisted annotation entries: 1201

## Follow-ups

1. Keep main bundle under 500 KB minified to remove current warning.
2. Re-run these measurements after any major tooling or collaboration changes.
3. Add browser trace captures for interaction timings in release candidate validation.
