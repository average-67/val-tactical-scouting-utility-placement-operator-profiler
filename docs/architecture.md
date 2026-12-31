# Architecture

Four small services around one PostgreSQL database. A match GRID publishes today is on a coach's screen tomorrow morning, without a build and without anyone's computer.

```mermaid
flowchart LR
  GRID(["GRID<br/>matches, vetoes, events"])
  coach(["Coach's browser"])

  subgraph app [Vantage]
    loader["grid_loader<br/>every night"]
    db[("PostgreSQL<br/>vantage-db")]
    backend["backend<br/>FastAPI"]
    frontend["frontend<br/>React behind Caddy"]
  end

  assets["Assets server<br/>logos, flags"]

  GRID -->|what changed| loader
  loader -->|one transaction| db
  db -->|views of schema api| backend
  backend -->|JSON| frontend
  frontend --> coach
  assets --> coach
```

| Service | Folder | What it does | Open to the internet |
| -- | -- | -- | -- |
| Pages | [frontend/](../frontend) | Caddy serves the built React app and passes `/api` on | yes, the only one |
| API | [backend/](../backend) | reads the database, counts, answers in JSON | no |
| Loader | [grid_loader/](../grid_loader) | asks GRID what changed, checks it, writes it, stops | no address at all |
| Database | [database/](../database) | tables, views and their history | no |

Each service has its own Dockerfile and is built only when its own files change. [compose.yaml](../compose.yaml) starts the same four on a laptop, so what we test is what runs. [Lookout](https://github.com/average-67/lookout), the sister app for League of Legends, has the same layout and its own database.

## From GRID to the page

1. **Load.** `grid_loader` compares each match with the fingerprint of the last load. New, changed and removed matches go into temporary tables, then into the real ones, in one transaction.
1. **Check.** [checks.sql](../database/sql/checks.sql) runs inside that transaction. One wrong row, and nothing is saved. An update that would change more than 10% of the matches stops and waits for a person.
1. **Notice.** The API looks for a new load every five minutes. It reads the new data beside the old, then swaps. Nobody waits and nobody sees half a load.
1. **Answer.** Each question is counted once and then kept until the next load. The questions coaches ask first are counted before the first visit.

A bad night is safe: the last good data stays, and `data_loading.load_logs` says what went wrong.

## The database

One rule decides where a thing goes: **a table holds what GRID sends, once. Everything we count from it is a view.** Two numbers on two pages cannot disagree, because there is one place where each is counted, and a new metric needs no new load.

```mermaid
flowchart LR
  subgraph tables [Tables, written by the loader]
    public["public<br/>leagues, teams, players,<br/>matches, games, rounds, vetoes"]
    events["events<br/>what happened inside a game,<br/>second by second"]
    raw["raw<br/>GRID's own final numbers,<br/>every field"]
    log["data_loading<br/>loads, fingerprints,<br/>GRID IDs, evaluations"]
  end
  views["views in public<br/>facts per round, team, player"]
  api["schema api<br/>what the API reads"]
  public --> views
  events --> views
  views --> api
  public --> api
```

| Schema | Holds | Why it is apart |
| -- | -- | -- |
| `public` | the tournament tree and one row per game, round, team and player | read by almost every question |
| `events` | kills, damage, casts, plants and defuses, orbs, movement | large, and only games with a timeline have it |
| `raw` | every number of GRID's final state as JSON | a field nobody uses yet is already saved |
| `data_loading` | the log of loads, a fingerprint per match, evaluations | the only place with GRID IDs, which never reach the API |
| `api` | views shaped for the pages | the API reads nothing else |

```mermaid
erDiagram
  leagues ||--o{ tournaments : has
  tournaments ||--o{ matches : has
  matches ||--|{ games : "is played as"
  maps ||--o{ games : "is played on"
  matches ||--o{ veto_steps : "bans and picks"
  games ||--|{ rounds : has
  games ||--|{ team_games : "one per side"
  games ||--|{ player_games : "one per player"
  teams ||--o{ team_games : plays
  players ||--o{ player_games : plays
  agents ||--o{ player_games : "is played in"
  rounds ||--|{ team_rounds : "one per team"
  rounds ||--|{ player_rounds : "one per player"
  player_rounds ||--o{ player_round_weapons : buys
  player_rounds ||--o{ player_round_abilities : charges
  rounds ||--o{ kills : ""
  rounds ||--o{ casts : ""
  rounds ||--o{ spike : ""
  rounds ||--o{ movement : ""
```

It holds 3,322 matches and 7,889 maps of the teams in the hackathon data and their opponents, 3.5 million events, in 1 GB.

- Our own small numbers are the keys. GRID IDs sit in one table and go no further.
- Every table has a primary key that says what a row is, and foreign keys and checks that refuse a row that makes no sense.
- Tables change only through [migrations](../database/migrations/versions). Views are files, made new by every migration run, so changing one is an edit and not a migration.
- A match that must not count, such as one GRID rolled back, stays in the table with an `excluded_reason`.

### Add a number to a page

1. Write it as a column or a view in [views.sql](../database/sql/views.sql). If GRID sends a field we have no column for, it is in `raw` already.
1. Give the API what it needs in [api.sql](../database/sql/api.sql) and [tables.py](../backend/src/val_scout/dao/tables.py). A test compares the two.
1. Count it in the service of its page and add a field to the answer in `schemas/`.
1. `uv run val-scout openapi`, then `npm run api` in `frontend/`: the page now has the new field with its type.

No data has to be loaded again for any of this.

## The API

Layers point one way, and [a test](../backend/tests/unit/test_import_rules.py) keeps it so:

`api` (routes, limits, errors) → `services` (what each page says) → `dao` (all SQL) → the views of `api`

- Endpoints and fields are in `contract/openapi.json` and at `/api/docs` on the running API. The frontend's client is generated from that file.
- The API sends values and codes. The frontend writes the sentences.
- The whole data set of one load is one object, `Dataset`. It never changes; a new load makes a new one.
- `evaluate` plays the seasons day by day, tests each rule on games it has not seen, and saves the result in the database. A call that did not hold up is shown as a record of what happened, never as advice.

### Numbers

- A share is `Share {count, total}`, shown as "12 of 20 rounds". The page greys a `total` under 8 and gives no verdict on it.
- A **record** says what happened. A **flag** is a call whose test held up on later games. `/api/accuracy` lists every test.

### Windows

`window` says which maps count:

| Key | Maps |
| -- | -- |
| `all` | every map in scope |
| `2026` | a season |
| an event slug | an event |
| `patches-11.04-11.09` | a patch range |
| `2026~patches-<a>-<b>` | a patch range inside a season or an event |

`GET /api/teams/{team}/filters` lists the windows a team has. With no `window`, comps, habits and vetoes use the team's latest patches, back to 5 maps. Operator, utility and spots use `all`, because the newest maps are mostly results only.

A team whose maps all came with results only has no buys, utility, weapons and positions. `/api/teams` says so per team (`detail: false`), and the app then leaves those pages out instead of showing empty blocks.

### Errors

Every error is `{"code": "...", "params": {...}}`.

| Status | Codes to expect |
| -- | -- |
| 404 | `window_not_found`, `map_not_found`, `team_not_found`; `no_games_in_window` (nothing for these filters); `no_round_detail` (maps there, but results only); `not_recorded` (the data never recorded it: most series have no veto) |
| 422 | `invalid_request` (a filter the route does not take is refused, never ignored); `invalid_opponent`, `same_team`, `map_required` |
| 401, 429 | wrong password; too many requests |

### Places on a map

Every layer is counted in cells of a 20 by 20 grid over Riot's minimap image: `cell = row * 20 + col`, row 0 at the top. A utility cell is where the caster stood, not where the ability landed.

## GRID data, what to know

Two sources, one set of tables; `games.source` says which.

- **The hackathon's files** have everything that happened inside a game. `games.has_timeline` marks them.
- **[GRID Open Access](deploy.md#grid-open-access)** has results, agents, vetoes and final numbers of many more games, and new ones every day.

Reading a feed of the hackathon's files:

- A feed is one `.jsonl.zst` per series, up to about 1 GB unpacked: stream it.
- `seriesState` is complete only when `includesFullState` is true. Merge partial states into the last full one by ID; a missing field is not a deletion.
- An event type reads `actor-action-target`. A `!` before the action reverses an earlier event, as in `series-!started-game`.
- Count only games with `session_valid = True`. IDs are strings; positions are in centimetres.
- Loadouts (`inventory.items`) are reliable in the full state at `round-ended-freezetime`.
- The full state at `game-ended-round` tells the charges each player had left.
- Seven ultimates never or hardly ever show as a cast (Astra, Chamber, Jett, Neon, Phoenix, Reyna, Veto). A used ultimate is read from `ultimatePoints`, which falls when one is used. One that is still up when the round ends (half of all Viper's Pits, some of the ultimates without a cast) costs its points only at the next round start, where the supplement logs such a Pit too. It stays unseen in the last round of a map, and at half time and in overtime, where everyone's points start again.
- `val-ability-supplements/` has the exact position and aim of each cast; join `grid_event_id` to the event `id`.
- VCT Americas 2025 positions come once per second, not five times.
