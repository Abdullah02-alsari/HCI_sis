# Running this imported project

This repository contains a React 19 + TypeScript + Vite course-registration
prototype in `main_project/`. Keep the existing directory structure and stack.

## Development

- Install the frontend dependencies: `cd main_project && npm ci`.
- Use Replit's **Run** button (the `Start application` workflow), or run
  `cd main_project && npm run dev`.
- Vite listens on `0.0.0.0:5000` and allows proxied development hosts.
- Build: `cd main_project && npm run build`.
- Unit tests: `cd main_project && npm test`.
- Lint: `cd main_project && npm run lint`.
- Existing browser tests: `cd main_project && npm run test:e2e`
  (requires Playwright Chromium; the tests start a separate server on port 5173).

## Prototype limitations

No secrets or database are required for the frontend demo. Use the demo-student
buttons on the sign-in page. Existing demo sign-in is not secure authentication:
profiles, schedules, and transcripts are stored in the browser's local storage,
not in a university system or shared database.

The optional live SIS bridge is `server/sis_backend.py`. It is not started by
the frontend workflow and live university sign-in has not been verified.
The frontend requests `/api/sis-login` on the same origin and retains the
imported demo fallback when the bridge is unavailable. Enabling live login
requires running the bridge, routing `/api` to it, and reviewing authentication
and credential handling before using real credentials.

Scraping scripts and academic documents are separate from the web app and are
not needed to run the preview.
