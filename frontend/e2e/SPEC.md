# Vantage end-to-end tests

A smoke suite for the current screens: desktop 1440 px, dark theme, Cloud9 (`APP.team`) as the team. One test per page loads it and checks the main heading, no console errors, no failed `/api/` answers (`watch`), and that every percentage carries its sample (`percentsWithoutSample`, which accepts `x/n` and `x of n`). A second test changes one filter, chip or picker and checks the URL and the page. The team list and Start also run once at 390 px (no horizontal overflow). The specs were written by Junie (Junie Lite) and checked by Claude Code; see `docs/jetbrains.md`.

## Specs

- `teams.spec.ts`: team list (Cloud9 first, search, region filter, a card opens Start; 390 px).
- `start.spec.ts`: Start (season filter in the URL; 390 px).
- `operator.spec.ts`: Weapons (the Operator route) (season and map filters).
- `utility.spec.ts`: Utility (opens on the most played map, Lotus, with round detail; season and map filters).
- `economy.spec.ts`: Economy (season filter).
- `players.spec.ts`: Players (season and map filters).
- `habits.spec.ts`: Habits (season filter; choosing a map for the comp).
- `veto.spec.ts`: Map veto (season filter).
- `counters.spec.ts`: Counters (season filter).
- `matchup.spec.ts`: Head to head (picking a team).
- `report.spec.ts`: Match report (opponent picker, print media renders without errors).
- `accuracy.spec.ts`: Accuracy (the record, the tested calls; the page has no filter).
- `info.spec.ts`: About, Terms of service and Privacy.
- `not-found.spec.ts`: the 404 page.

Known, allowed in the specs: the Operator and Utility pages log a React duplicate-key warning (the specs filter exactly that text; drop the filter when the fix merges); the report asks for Operator data of maps the team never played and gets 404 (allowed in `report.spec.ts` only). The season filter picks 2025 (`APP.filters`): 2026 has no player or round detail in the data, so Players and Utility answer 404 there.

## Shared files

- `smoke.ts`: `useDesktopDark` and `usePhoneDark` (viewport and dark theme for a file or a `describe`), `smoke(page, path, heading)` (open, heading, sample check; returns the collected errors), `noOverflow`.
- `helpers.ts`: `watch` (collects console errors, page exceptions and `/api/` answers of 400 or more; logs API calls to `CALLS`), `open`, `openFilters`, `setTheme`, `percentsWithoutSample`, `seriousAxe`, and the `VIEWPORTS` and `THEMES` lists.
- `fixtures.ts`: `test` and `expect`; `test` caches GET answers of `/api/` across tests and waits out a 429.
- `app.ts`: `APP`, what differs between the two apps (name, team, opponent, routes, filters), so a spec can be shared with LoL.
- `global-setup.ts`: clears the logged API calls before a run.

## Run

Start the API (`uv run val-scout serve`, port 8200) and `npm run dev -- --port 5174`, then `npm run e2e` from `frontend/`; `E2E_BASE_URL` points it at another dev server, or at the built app the API serves (`npm run build`, then `val-scout serve`). Back-to-back runs from one machine pass the API's rate limit: serve with `VAL_SCOUT_RATE_LIMIT=100000` for them. The API needs Cloud9 and Sentinels (`APP.team`, `APP.opponent`) and Cloud9's maps Lotus, Haven and others, so a small test export of Cloud9 and its top opponents is enough. `playwright.config.ts` runs `e2e/` with system Chrome, one worker, no retries. `playwright.baseline.config.ts` and `npm run e2e:visual` are for screenshot baselines, which stay out of git. CI does not run e2e.
