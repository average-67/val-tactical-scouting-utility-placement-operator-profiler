# Architecture

How the app gets from GRID files to a coach's screen. Endpoints and fields are in `contract/openapi.json` (also at `/docs` on the running API), what each feature answers is in [features.md](features.md), and code layout is in [backend/AGENTS.md](../backend/AGENTS.md) and [frontend/AGENTS.md](../frontend/AGENTS.md).

```mermaid
flowchart LR
  G["GRID files<br/>outside the repo"] -->|ingest| B[("build.duckdb<br/>stays on this machine")]
  B -->|evaluate| E["docs/evaluation.md"]
  B -->|"export + leak scan"| A[("app.duckdb<br/>results only")]
  A --> S["API and MCP server"]
  S --> R["React app"]
```

## One data path

1. `ingest` reads the GRID feeds into the build database, `.cache/build.duckdb`. It holds licensed detail and never leaves the machine.
1. `evaluate` tests which habits hold on later maps and writes [evaluation.md](evaluation.md).
1. `export` computes every answer ahead of time and writes the app database, `backend/data/app.duckdb`. Its last step is a leak scan: one finding fails the run and the previous file stays.
1. `serve` reads only the app database, the same on a laptop and on the server. It refuses to start without the file, or with one written by older code (`EXPORT_VERSION`).

Most answers are looked up by feature, team, window, opponent and map. The matchup, the sheet, the counters and the veto plan are put together from stored rows when asked.

## Numbers

- A share is `Share {count, total}`, shown as "12 of 20 rounds"; the field name gives the unit. The app greys a `total` under 8 and gives no verdict on it.
- A **record** says what happened. A **flag** is a call whose test held up on later maps. `/api/accuracy` lists the result of every test, and only flags read like advice.
- The API sends values and codes; the frontend writes the sentences.

## Windows

`window` says which maps count:

| Key | Maps |
| -- | -- |
| `all` | every map in scope |
| `2026` | a season |
| an event slug | an event |
| `patches-11.04-11.09` | a patch range |
| `2026~patches-<a>-<b>` | a patch range inside a season or an event |

`GET /api/teams/{team}/filters` lists the windows a team has. With no `window`, comps, habits and vetoes use the team's latest patches, back to 5 maps. Operator, utility and spots use `all`, because recent patches are mostly result-only games.

A team whose games all came with results only has no buys, utility, weapons and positions. `/api/teams` says so per team (`detail: false`, read from the stored answers); the app then leaves out its economy, habits, weapons and utility instead of showing empty blocks.

## Errors

Every error is `{"code": "...", "params": {...}}`.

| Status | Codes to expect |
| -- | -- |
| 404 | `window_not_found`, `map_not_found`, `team_not_found`; `no_games_in_window` (nothing for these filters); `no_round_detail` (maps there, but results only); `not_recorded` (the data never recorded it: most series have no veto) |
| 422 | `invalid_request` (a filter the route does not take is refused, never ignored); `invalid_opponent`, `same_team`, `map_required` |
| 401, 429 | wrong password; too many requests |

## Links in the app

- The team is in the path, `/teams/<team>/<page>`. Filters are search parameters, and each page declares the ones it reads.
- Only the map and the next opponent go along from page to page (`useCarriedSearch`). Every other filter, a block's own switches (`useChoice`) and the open match stay in the address of their page, so a copied link opens the same view. A card still links with the filters behind its own number. Economy, Maps and Match report count every map, so their address never holds one (`withoutMap`).
- `vs` is the opponent on a page about two teams. `against` narrows a page about one team to its maps against one opponent.
- An old `/veto` address opens Maps, or Head to head when it holds a played veto.
- Report edits stay in the browser (local storage). A shared link carries the selection, not the notes.

## Maps

Every layer is counted in cells of a 20 by 20 grid over Riot's minimap image: `cell = row * 20 + col`, row 0 at the top. A utility cell is where the caster stood, not where the ability landed.

## GRID data, what to know

- Start from `val/series.csv` and `meta/*.csv`; open a feed only for in-game detail. A feed is one `.jsonl.zst` per series, up to about 1 GB unpacked: stream it with `compression.zstd.open(path, "rt")`.
- `seriesState` is complete only when `includesFullState` is true. Merge partial states into the last full one by ID; a missing field is not a deletion.
- An event type reads `actor-action-target`. A `!` before the action reverses an earlier event, as in `series-!started-game`.
- Count only games with `session_valid = True`. IDs are strings; positions are in centimetres.
- Loadouts (`inventory.items`) are reliable in the full state at `round-ended-freezetime`.
- The full state at `game-ended-round` tells the charges each player had left (`loadouts.unused`).
- Seven ultimates never or hardly ever show as a cast (Astra, Chamber, Jett, Neon, Phoenix, Reyna, Veto). A used ultimate (`loadouts.ult`) is read from `ultimatePoints`, which falls when one is used. One that is still up when the round ends (half of all Viper's Pits, some of the ultimates without a cast) costs its points only at the next round start, where the supplement logs such a Pit too. It stays unseen in the last round of a map, and at half time and in overtime, where everyone's points start again.
- `val-ability-supplements/` has the exact position and aim of each cast; join `grid_event_id` to the event `id`.
- VCT Americas 2025 positions come once per second, not five times.

## MCP server

`uv run val-scout mcp` gives an AI assistant one read-only tool per read endpoint, over a running `serve`. Each tool states the type of its answer, taken from the contract, and answers data beside the text, so a client in code mode can call it from typed code. It speaks the current MCP version (2026-07-28) and the older ones that open with a handshake. The password goes only to this machine or over https. `.mcp.json` (Claude Code) and `.junie/mcp/mcp.json` (Junie) start it. `VAL_SCOUT_API` sets the address and `VAL_SCOUT_PASSWORD` the password.
