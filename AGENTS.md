# AGENTS.md — Orca Demo Board

This repository is a deliberately small demo project for learning how to develop with Orca (Agent Development Environment). Keep changes focused and easy to review in a diff.

## Commands

```bash
npm run dev      # start the local static server (auto-increments port if busy)
npm test         # pure logic tests + HTTP server tests
npm run check    # syntax checks + full test suite
```

There are **no npm dependencies** and no build step. Do not run `npm install` unless you intentionally add a dependency (see rules below). Open `http://localhost:4173` after starting the server.

## Architecture

- `index.html` — application shell, dialog markup, and theme bootstrap.
- `src/styles.css` — design tokens, light/dark themes, responsive board layout.
- `src/task-store.js` — pure state logic exposed as a UMD module (`window.TaskStore` in the browser, `require()` in Node), including JSON export/import validation.
- `src/app.js` — DOM rendering, filtering, drag & drop, dialog, theme, localStorage persistence, toast/undo.
- `server.js` — Node standard-library static server (serves `index.html`, `src/*`, and `/api/health` only).
- `tests/task-store.test.js` — unit tests using Node's built-in `assert`.
- `tests/server.test.js` — HTTP smoke tests using Node's built-in `http`.
- `orca.yaml` — Orca setup script, default tabs, and startup policy.
- `.worktreeinclude` — local ignored files copied into each new worktree.

## Rules

1. **Stay zero-dependency.** Use browser/Node standard APIs. Do not add frameworks, bundlers, or packages without an explicit request.
2. **Keep user-facing copy in Traditional Chinese** (buttons, labels, errors, empty states, README).
3. **Keep the project Node 10 compatible** (no `??`, `?.`, `replaceAll`, `structuredClone`, `fs.rmSync`, or built-in `node:test`). The recommended runtime is Node 18+, but the demo should still run on older Node installations.
4. **Preserve the state contract.** localStorage key is `orca-demo-board:v1`; task shape is `{ id, title, description, status, priority, category, createdAt, updatedAt }`; statuses are `todo`, `in_progress`, `done`; priorities are `high`, `medium`, `low`.
5. **Put behavior in `src/task-store.js`, not the DOM layer.** Every new store behavior needs unit tests in `tests/task-store.test.js`.
6. **Escape user content.** Render task titles, descriptions, and categories with `textContent` (never interpolate them into `innerHTML`).
7. **Keep the diff surgical.** One task per branch/worktree. Do not reformat unrelated files.
8. **Run `npm run check` before declaring work complete.**

## Acceptance checklist

- [ ] `npm run check` passes.
- [ ] `npm run dev` serves the app and `GET /api/health` returns `{ "ok": true }`.
- [ ] New behavior works with an empty board, a full board, and filtered results.
- [ ] Light and dark themes both remain legible.
- [ ] Keyboard focus is visible and dialog controls have accessible names.
- [ ] README or `docs/demo-script.md` is updated if user-visible behavior changes.
