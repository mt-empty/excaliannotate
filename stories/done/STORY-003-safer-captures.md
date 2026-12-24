---
id: STORY-003
title: Safer captures
status: done
---

## Goal
Capturing a page can't be used to read private services, and leaves nothing running.

## Acceptance Criteria
- [x] A name that resolves to a private address is refused with a clear message
- [x] During a capture, nothing the page does reaches a private address: redirects, embedded pages, images or scripts
- [x] Ordinary public pages are still captured
- [x] When a capture times out, is too large, or the user gives up, its container is removed

## Out of Scope
- Accounts or login.
