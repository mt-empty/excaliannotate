# Frontend

Vanilla TypeScript + Vite. No UI framework.

- `src/main.ts` — entry; wires routes
- `src/router.ts` — minimal History API router (`<a data-link>` for client-side nav)
- `src/pages/` — page render functions: `render(outlet, ...)`
- `src/lib/dom.ts` — `h()` element helper
- `src/services/` — Zod schemas and API client

```bash
pnpm dev     # http://localhost:5173
pnpm test
pnpm lint
```
