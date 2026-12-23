# Architecture

Excaliannote lets you annotate a web page snapshot with highlights, drawings and notes.

## How it fits together

1. The user submits a URL.
2. The backend validates it (public addresses only), captures a self-contained HTML snapshot with SingleFile, and stores it as a session.
3. The frontend loads the snapshot in an iframe and layers annotation tools over it.
4. Annotations are saved back to the session and can be reopened from its link.

## Components

- **Backend** — Rust web service with SQLite storage. Owns sessions, snapshot capture, and URL safety checks.
- **Frontend** — TypeScript single-page app with no UI framework. Owns the annotation experience.
- **Snapshot engine** — SingleFile, run in an isolated container.

## Annotation model

- **Highlights** are stored as text quotes (the selected text plus surrounding context), so they survive small changes to the page.
- **Drawings** are stored as a single serialized canvas covering the whole document.

## Principles

- Canvas-first, chrome-last.
- Tools are explicit modes; nothing changes mode implicitly.
- Every action is undoable.
- Local-first: drafts survive refreshes and crashes.
- Single-user and simple. No realtime collaboration or accounts.

## Security

- User-supplied URLs are checked to block local and private network targets.
- Snapshots run in a throwaway container and are size- and time-limited.
- CORS is restricted to configured origins in production.
