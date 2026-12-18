# Frontend guide

The VALORANT scouting app lets a coach pick a team, narrow the games to study and carry findings into a report. The React app reads aggregate answers from the API, not GRID feeds or DuckDB. See the [backend guide](backend-guide.md) for how those answers are produced and [frontend conventions](../frontend/AGENTS.md) for design, asset and licensing rules.

## 1. Find a page and follow a request

### Find a page

The [navigation table](../frontend/src/lib/nav/nav.ts) is a quick map from a coaching task to its route. Every scouting page sits under the team it scouts, `/teams/<team>/<page>`. The featured links are Operator, Utility, Economy and Match report; the rest are grouped in the app menu.

| Group | Route | Page |
| -- | -- | -- |
| Scout | `/teams/<team>` | Start |
| Scout | `/teams/<team>/spots` | Spots |
| Scout | `/teams/<team>/players` | Players |
| Scout | `/teams/<team>/habits` | Habits |
| Scout | `/teams/<team>/veto` | Map veto |
| Prepare | `/teams/<team>/counters` | Counters |
| Prepare | `/teams/<team>/matchup` | Head to head |
| Featured | `/teams/<team>/operator` | Operator and other selected weapons |
| Featured | `/teams/<team>/utility` | Utility placement and abilities |
| Featured | `/teams/<team>/overview` | Economy: which maps and buys win rounds |
| Featured | `/teams/<team>/report` | Match report |
| Other | `/accuracy` | Accuracy |
| Other | `/about` | About |

`/teams` is the team chooser. `/` opens the saved team's Start page, or the chooser when no team is saved. Old links such as `/operator?team=x` or `/maps/utility` are redirected to the team route by [the catch-all route](../frontend/src/routes/$.tsx). An unknown team shows a "team not found" page.

### How a link is scoped

The team is in the path; [page-search.ts](../frontend/src/lib/nav/page-search.ts) reads the search parameters: `window`, `vs`, `against`, `map`, `side`, `player`, `agent`, `ability` and `weapon`. Each route declares the subset it supports with `pageSearch(...)`. `vs` is the opponent on the two-team pages (Start, Head to head, Map veto, Report); `against` narrows a one-team page (Utility, Operator) to the games against one opponent. An old `opponent` parameter is renamed to `vs` on the two-team pages. An empty `window` is treated as absent, not as a named window.

For example, the [Operator page](../frontend/src/routes/teams.$team.operator.tsx) sends `against` as the API's `opponent`; its `side` choice changes the display but is not part of that request. The [Utility page](../frontend/src/routes/teams.$team.utility.tsx) reads `against` as its opponent and uses `side`, `agent`, `player` and `ability` to filter what it displays. Check the route before assuming a query parameter has the same effect everywhere. Report edits do **not** travel in the URL: the [report store](../frontend/src/lib/report/report-store.ts) saves drafts in local storage by game, team, opponent and window. Sharing a scouting link shares the selection, not the coach's notes or layout.

### Trace an Operator request

[main.tsx](../frontend/src/main.tsx) connects TanStack Router to the shared React Query client. Pages live in [src/routes/](../frontend/src/routes/); the Vite router plugin builds `src/routeTree.gen.ts` from those files. Edit the route, not the generated tree.

The [Operator route](../frontend/src/routes/teams.$team.operator.tsx) shows how to follow a selection through the app:

1. The route reads `team` from the path and `window`, `map`, `against`, `weapon` and `side` from the search. It calls `useOperator` with the team, window, map, weapon and `against` as the API's `opponent`. Side is a display choice, not a filter on this request.
1. The hook comes from [the generated client](../frontend/src/api/generated.ts). [ScoutClient](../frontend/src/lib/query/query.ts) can keep the previous answer visible while a filter changes, but not when the team or opponent changes. This keeps the old team's numbers out of the new team's view.
1. `PageHead` receives the scope returned by the API; `Status` handles loading and unsuccessful responses. `ok()` unwraps only a 200 response. If the selected weapon has too few held rounds, the page offers a different weapon or a broader filter instead of drawing a holder profile.

## 2. Showing evidence

The API returns counts and codes; the frontend supplies the coach-facing words. Use [RateText](../frontend/src/components/shared/rate.tsx) for a `Rate` and the [rate helpers](../frontend/src/lib/stats/rate.ts) when deciding whether it supports a verdict. Check `hidden` **before** interpreting a zero denominator.

| Answer | What to show |
| -- | -- |
| `hidden` | Too few games to publish. The zeroed counts are not a measured zero. |
| Not hidden and `n === 0` | None in this window. There is no percentage to show. |
| `thin` with `n > 0` | Show `x/n` with its unit, but draw no verdict from fewer than eight observations. |
| Published, not thin | Keep the count and unit alongside any percentage or comparison. |

A 404 with `no_games_in_window` means the selected filters yielded no games. It is not a connection failure: if the API itself cannot be reached, the shell shows a server warning instead.

## 3. Follow the Utility map and list data

The [Utility route](../frontend/src/routes/teams.$team.utility.tsx), through [useUtilityView](../frontend/src/hooks/utility-view.ts), makes two requests for the selected team, map, window and opponent: `useMapsUtility` supplies the map layer, while `useSpots` supplies the ability and spot rows. The route builds map cells from the first response and the ability list from the second, then joins them by ability. `PageHead` exposes the supported shared filters; side, agent, player and ability narrow the displayed data in the route. The class selector is local component state, not a URL filter, so it is not preserved in a shared link.

The map is a picture of **where the caster stood**, not where an ability landed. The API serves every cell with a cast; one with few casts carries the thin mark. Its cast rate is `cell casts / total marked-cell casts` for the currently drawn cells, after side and ability filters; it is not a percentage of rounds. When no side is selected, the attacker and defender KPIs divide their marked-cell casts by that same total. This denominator matters when explaining the map's percentages.

There is an important player-filter caveat: the list can retain abilities associated with the selected player at listed spots, but the map data has no caster identity, so it still draws all casts of those abilities. Do not describe that map as the selected player's individual cast locations.

## 4. How to use it

### 4.1 Run locally

1. From the VALORANT repository root, run `uv sync --extra local`. The API needs `backend/data/app.duckdb`; if it is missing, follow the ingest and export commands in the [backend guide](backend-guide.md#41-commands).
1. Run `uv run val-scout serve` and leave it running on port 8200.
1. In another terminal, change to `frontend/`, run `npm ci`, then `npm run dev -- --port 5174`. Open the URL Vite prints and pick a team at `/teams`. The [Vite config](../frontend/vite.config.ts) forwards `/api` to `http://localhost:8200`, so the browser calls the same origin as the page.

### 4.2 Commands

Run these from `frontend/`:

| Command | What it does |
| -- | -- |
| `npm run api` | Regenerate hooks and types with Orval after the backend updates `contract/openapi.json`. Do not edit the contract or `src/api/generated.ts` by hand. |
| `npm run lint` | Check the frontend with Oxlint. |
| `npm test` | Run the Vitest suite in jsdom. |
| `npm run build` | Type-check with TypeScript and build the production bundle in `dist/`. |
| `npm run e2e` | Run Playwright against the already-running frontend and API. |
| `npm run e2e:visual` | Run the separate screenshot baseline suite. |

### 4.3 API routing and browser tests

In local development, the [Vite config](../frontend/vite.config.ts) proxies `/api` to `http://localhost:8200`. On Railway one image serves the React app and the API on one origin (the [Dockerfile](../Dockerfile)), so `/api` needs no rewrite or CORS setting.

Vitest uses jsdom, finds unit tests in `tests/` (mirroring `src/`) and excludes `e2e/`. The [Playwright config](../frontend/playwright.config.ts) runs end-to-end tests against servers you start separately, with a default base URL of `http://localhost:5174`; set `E2E_BASE_URL` if Vite uses another address. It launches system Chrome, using `/usr/bin/google-chrome-stable` by default, or the executable specified by `CHROME`.
