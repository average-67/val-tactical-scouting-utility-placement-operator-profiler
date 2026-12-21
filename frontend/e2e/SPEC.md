# Roundbook end-to-end tests

No specs exist yet: the old ones tested screens from before the redesign and were deleted. New specs for the current screens come later, one branch per app.

What stays in `e2e/`:

- `helpers.ts`: `watch` (collects console errors and logs API calls to `CALLS`), `open`, `openFilters`, `setTheme`, `percentsWithoutSample`, `seriousAxe`, and the `VIEWPORTS` and `THEMES` lists.
- `fixtures.ts`: `test` and `expect`; `test` caches GET answers of `/api/` across tests and waits out a 429.
- `app.ts`: `APP`, what differs between the two apps (name, team, opponent, routes), so a spec can be shared.
- `global-setup.ts`: clears the logged API calls before a run.

`playwright.config.ts` runs `e2e/` against `E2E_BASE_URL` (default `http://localhost:5174`) with system Chrome, one worker, no retries; `npm run e2e` runs it. `playwright.baseline.config.ts` and `npm run e2e:visual` are for screenshot baselines, which stay out of git.
