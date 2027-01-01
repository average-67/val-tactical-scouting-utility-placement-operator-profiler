# Database

PostgreSQL 18. One database per app, with a user of its own. The files are in [database/](../database).

One rule decides where a thing goes: **a table holds what GRID sends, once. Everything we count from it is a view or a function.** So each number is counted in one place, and a new number needs an edit of a view and no new load.

```mermaid
flowchart LR
  subgraph tables [Tables, written by the loader]
    public["public<br/>leagues, teams, players,<br/>matches, games, rounds, vetoes"]
    events["events<br/>what happened inside a game,<br/>second by second"]
    raw["raw<br/>GRID's own final numbers,<br/>every field"]
    log["data_loading<br/>loads, fingerprints,<br/>GRID IDs, test results"]
  end
  views["views in public<br/>facts per round, team, player"]
  api["schema api<br/>what the API reads"]
  public --> views
  events --> views
  views --> api
  public --> api
```

## Schemas

| Schema | Holds | Why it is apart |
| -- | -- | -- |
| `public` | the tournament tree, and one row per game, round, team and player | read by almost every question |
| `events` | kills, damage, casts, plants and defuses, orbs, revives, movement | large, and only games with a timeline have it |
| `raw` | every number of GRID's final state, as JSON | a field nobody uses yet is already saved |
| `data_loading` | the log of loads, a fingerprint per match, the results of our tests | the only place with GRID IDs, which never reach the API |
| `api` | views and functions shaped for the pages | the API reads almost nothing else |

## Main tables

```mermaid
erDiagram
  matches ||--o{ veto_steps : "bans and picks"
  matches ||--|{ games : "is played as"
  games ||--|{ team_games : "one per team"
  games ||--|{ player_games : "one per player"
  games ||--|{ rounds : has
  rounds ||--|{ team_rounds : "one per team"
  rounds ||--|{ player_rounds : "one per player"
  rounds ||--o{ casts : ""
  rounds ||--o{ kills : ""
```

It holds 3,322 matches with 7,889 maps and 3.5 million events in 1 GB, for the teams in the hackathon's data and their opponents.

- **Our own small numbers are the keys.** GRID's IDs sit in one table, `data_loading.grid_ids`, and go no further.
- **The database refuses rows that make no sense.** Every table has a primary key that says what a row is, foreign keys, and checks. Two winners in one game or round, or two plants in one round, are impossible: an index allows one.
- **A match that must not count stays, with its reason.** `matches.excluded_reason` says if GRID marked it as wrong, if it was not finished, or if its data is missing.

## Views

[views.sql](../database/sql/views.sql) turns the rows into facts: who played whom, how each round was bought, opened and won, plants, kills, casts, vetoes, rosters, places on the map. [api.sql](../database/sql/api.sql) gives them the shape the pages need. The API knows these views by [tables.py](../backend/src/val_scout/dao/tables.py), and a test compares the two lists.

## Migrations

Tables change only through numbered steps in [migrations/versions/](../database/migrations/versions). Views, functions and server settings are files in [sql/](../database/sql). Every run drops the views, runs the steps that are missing, and makes the views again, all in one transaction. So changing a view is an edit, and a run that fails changes nothing.

## Checks

[checks.sql](../database/sql/checks.sql) is a list of questions, and each counts what is wrong: two teams and one winner in every game, ten players, no gap in the game numbers, scores that match the games won, a killer and a victim who were in the game, and more like these. Zero is the only right answer. The checks run inside the transaction of every load, so wrong data is never saved. A test breaks one thing for each check and expects the check to find it. Other [tests](../database/tests/test_standards.py) keep the tables in one style: every table has a key, every link is checked, a yes or no starts with `is_` or `has_`, a time ends with `_at`.

## The log of loads

`data_loading.load_logs` has one row per load: when it started, how it ended (`completed`, `failed` or `refused`), how many matches were added, changed, removed or unchanged, which version of the rules it ran with, and a message. `load_log_matches` says which matches each load touched. What a load does is in [data-pipeline.md](data-pipeline.md).

## What makes it fast

- **The API reads each view once** and keeps the rows until the next load, so most questions never reach the database.
- **Indexes for the questions we ask.** The rounds of a team are read straight from an index that holds all the columns they need.
- **Settings for a database of this size** are in [server.sql](../database/sql/server.sql): random reads count as cheap because the data fits in memory, compiling queries is off because ours are short, and the planner may reorder joins of up to 12 tables.
- **Connections are read-only for the API.** It cannot change the data it shows.
