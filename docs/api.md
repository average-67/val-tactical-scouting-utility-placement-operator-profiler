# API

FastAPI over the views of the schema `api`. It counts and answers with values; the pages write the sentences. The code is in [backend/](../backend).

The running API describes itself at `/api/docs`: every route starts with the decision of a coach that it helps with.

## Layers

```mermaid
flowchart LR
  request(["request"])
  middleware["middleware<br/>guard, cache"]
  routes["routes<br/>one per question"]
  services["services<br/>count"]
  dao["dao<br/>all SQL"]
  db[("views of<br/>schema api")]
  request --> middleware --> routes --> services --> dao --> db
```

| Layer | Job | May use |
| -- | -- | -- |
| `api` | routes, parameters, limits, errors | everything below but `evaluate` |
| `evaluate` | tests our calls on past games, see [forecasts.md](forecasts.md) | `services` and below |
| `services` | counts what each page shows, grouped by subject | `dao`, `schemas`, `core` |
| `dao` | reads the views, the only place with SQL | `schemas`, `core` |
| `schemas`, `core` | the shape of the answers; the rules of the game and the arithmetic | nothing of the above |

Imports point one way only. [A test](../backend/tests/unit/test_import_rules.py) fails when one points back, when SQL is written outside `dao`, or when a file other than `core/settings.py` reads the environment.

## What an answer looks like

```json
{ "count": 12, "total": 20 }
```

- **Every share is a `Share`**, the count and the total behind it. A page shows it as "60% (12/20 rounds)". So no percentage travels without its sample.
- **Values and codes, no sentences.** The same answer serves a page, a printed report and a test.
- **No GRID IDs.** Teams are slugs, players are handles, a series is `date-team-team`.
- **A record or a flag.** A record says what happened. A flag is a call that held up in a test. `/api/accuracy` lists every test with its result.

## Which maps count

The routes of a team share their filters, as query parameters. The most important one is `window`:

| `window` | Maps |
| -- | -- |
| `all` | every map we have |
| `2026` | a season |
| `<event>` | an event |
| `patches-11.04-11.09` | a range of patches |
| `2026~patches-11.04-11.09` | a range of patches inside a season or an event |

`GET /api/teams/{team}/filters` lists the windows of a team. There are no "last 30 days" windows: teams change with patches, events and seasons.

Without a `window`, an answer uses the team's latest patches, back to 5 maps, or its latest season if that is not possible. Weapons, utility, spots and the spike use all maps, because the newest ones are mostly results only. We tested it: on 1,266 team-maps of 2026, the latest patches predicted the next five agents better than the season, the event or the whole history. The pages open on all maps, so a filter means the same everywhere.

A filter that a route does not know is refused, never ignored. So an answer always counts what was asked.

**The league beside a team** counts the maps this team did not play, on both sides. The team's opponents in its own maps are left out as well, because their numbers there are the team's own, turned round.

**Small samples.** Under 8 rounds or maps the page greys a number and gives no verdict. Some calls need more: a usual map pick needs 2 series, a spot habit 4 maps.

**Results only.** Many maps have a result and final numbers but no timeline. They count in records, vetoes, line-ups and history, and never in a number built from events. If nothing with a timeline is left, the answer is 404 `no_round_detail`.

## Why it is fast

- **One load, one object.** Everything the API knows about one load is one `Dataset`, which never changes. A new load is read beside the old one, then swapped in. The answers of the old load go with it, so there is nothing to clear by hand.
- **Rows are read once** per load, and kept in memory.
- **A ready answer is kept** as finished JSON, by its path and its filters. The first time a question takes 2 to 100 ms, after that about 3 ms.

## Protection

- The API has no public address. Caddy passes `/api` on to it, see [infrastructure.md](infrastructure.md).
- A client may send 1,200 requests a minute. More gets 429.
- An optional password covers the whole app except `/api/health`. Ten wrong ones block an address for a minute.
- The API connects to the database read-only, and every answer carries strict security headers.
- Only `GET` requests exist: nothing can be written through the API.

## Errors

Every error has one shape: `{"code": "...", "params": {...}}`. The page turns the code into a sentence that says what to do next.

| Status | Codes |
| -- | -- |
| 404 | `team_not_found`, `window_not_found`, `map_not_found`; `no_games_in_window` (nothing for these filters); `no_round_detail` (maps there, but results only); `not_recorded` (the data never had it: most series have no veto) |
| 422 | `invalid_request`, `invalid_opponent`, `same_team`, `map_required` |
| 401, 429 | `unauthorized`, `rate_limited` |

## The contract

[contract/openapi.json](../contract/openapi.json) is written from the code by `uv run val-scout openapi`. `npm run api` makes the frontend's typed client from it. CI fails when the file and the code differ, so the two sides cannot drift apart.

[backend/http/](../backend/http) has a request with checks for every endpoint, to run from PyCharm or WebStorm. A test fails when an endpoint has none.
