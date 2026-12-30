# vantage-db: the PostgreSQL database of Vantage

One database for this app only. Its tables, rules and data come from this folder and nothing else. The app itself still reads DuckDB; this database is the next step and runs on one computer.

It holds every match GRID has of the 159 teams in the hackathon data, from 2022 on. Since 2025 it also holds every match of the teams they met. The oldest years say less: no patch before the autumn of 2024, and only the result for seven games of 2022.

| Group of tables | What is in it |
| -- | -- |
| `public` | lists (teams, players, patches), matches, games, numbers per game, what happened in every round |
| `events` | one row per thing that happened, with its time: a kill, an objective, a place of a player |
| `raw` | every other number GRID gives, unchanged |
| `data_loading` | how the data got here: what every update did (`load_logs`), which of our numbers is which GRID ID, the version of the tables. No page reads it |

| I want to | Do (in this folder) |
| -- | -- |
| Look at the diagram, tables, questions, metrics, updates | `./start.sh`, then http://localhost:8301 |
| Load what is new or different | `./update.sh` |
| The same, after reading new match files | `./update.sh files` |
| The same, after asking GRID Open Access for new matches | `./update.sh grid`, with the GRID key set in the terminal |
| Load only what is new at GRID, without any file (runs every night) | `./update.sh new`, with the GRID key set in the terminal |
| See what an update would change | `uv run python sync.py --plan` |
| Measure the speed | `uv run python bench.py` |
| Check that everything is saved, and saved right | `uv run python audit.py`, `compare.py` |
| Test | `uv run python test_sync.py`, `test_metrics.py`, `test_feed.py`, `test_standards.py`, `test_repeat.py` |
| Rehearse a night, without a key | `uv run python test_grid_open_access_data_loading.py` (half a minute) |
| The same for `./update.sh grid` | `uv run python test_grid.py` (a few minutes) |

## Add something

**A metric**: one entry in `metrics.toml`. It works at once with every filter and every split.

```toml
[late_plants]
label = "Plants after 1:00 per map"
table = "events.spike"
where = "x.action = 'planted' and x.happened_at >= 60"
per_game = true
needs = "f.has_timeline"
show = "number"
```

A widget then asks for it: `/api/metrics?metric=late_plants&by=map&team=Cloud9`.

**A column or a table**: Alembic keeps the versions.

1. `uv run alembic revision --rev-id 0002 -m "solo kills"` makes the file. Write the `alter table` in it, with a note for the column.
1. Fill it in `rows.py`: `... as solo_kills`.
1. `./update.sh`: the column is added and filled for every game, and the views show it.

**Rename or remove a column**: the same way, and the same name in `rows.py`.

**A change to a view**: edit `views.sql`. Views hold no data and are made again on every update.

Never edit a version that already ran. Add the next one.

**One table for all, then filters.** Save a thing for every player and moment, not for one case. The case is a filter, or a view of one line:

```sql
create view sniper_positions as select * from movement_points where weapon_kind = 'sniper';
```

| Everything about | Filter by |
| -- | -- |
| `movement_points`: where every player was | side, seconds, player, weapon, weapon kind |
| `events.spike`: plants, defuses, pickups, drops | action |
| `player_weapons`: kills with each weapon | round, side, weapon, player |
| `player_round_facts`: every player in every round | weapon, where the weapon came from, side, first kill |
| `team_round_facts`: every team in every round | side, buy, weapons, plant |
| `map_places`: all that happened on the map | kind, player, weapon, ability, side |
| `matches`, or `match_list` with names | status: planned, played, excluded (with the reason) |

**A new table, or not?** A new table only when one row means something else (a match, a game, a kill). The same thing in another state is a column (`matches.status`). What can be added up from another table is a view.

**An index** only for a table with more than about 10,000 rows, starting with what a page filters by: `(team_id, game_id)` or `(player_id, game_id)`. Every key is an index already. Measure with `bench.py` before and after.

## The rules of the tables

`test_standards.py` checks them:

- A table holds what GRID sends, once. What we count from it ourselves is a view, so two numbers can never disagree.
- Every table in `events` starts the same: the game, the number in the game, when, who, for which team.
- `action` is what was done (ban, pick, bought, planted). `kind` is what sort of thing it is (a rifle, a dragon). The note of the column lists the words.
- JSON only in `raw`, where GRID's numbers stay as they came.
- Every table has a key, every table and column has a note.
- One name means one thing, with one type. A yes or no starts with `is_` or `has_`, a time ends with `_at`, an amount says its unit.
- A fixed list of words is a type, so a wrong word cannot be saved.
- Every column that ends with `_id` is a link the database checks.
- Empty means "not known", never 0. Open Access has only final numbers: such notes say "timeline only".

## How an update works

1. Read: the match files become clean rows on this computer. Only new or changed files are read.
1. Compare: every match gets a hash of all its rows. The database remembers the last one.
1. Judge: more than 10% of the matches changed, or more than 1% gone, stops the update until you say `--accept "why"`.
1. Write: new matches are added, changed ones replaced whole, the rest is not touched.
1. Check: `checks.sql` must find 0 wrong rows. Steps 4 and 5 are one step for the database: all or nothing.
1. Log: one row in `data_loading.load_logs`: running, then completed, failed or refused, with the message.

| What goes wrong | Then |
| -- | -- |
| It is stopped or the computer turns off | nothing is saved, the next update does it again |
| Two updates at once | the second one says so and stops |
| A broken match file | the update stops and names the file; the pages keep the last good data |
| GRID sends a new name | the number is kept in `raw`, and the update says `NEW NAME FROM GRID` |
| A new league | it is saved under GRID's name with an empty tier, and the update tells you to add it to `LEAGUES` in `rows.py` |
| Two squads have one name (Xipto) | they stay two teams when they play in the same months |
| One team or player has two GRID IDs | they become one |
| A planned match is played | the same row in `matches`, its status becomes `played` |

## Every night

`python grid_open_access_data_loading.py` is the whole job. It belongs to this app: it writes only to this app's database, with this app's GRID key.

| Step | What |
| -- | -- |
| Where was I? | `load_logs.grid_checked_at` of the last good run. Not a last ID: GRID's IDs are not in the order of play, and GRID corrects old matches |
| Ask | GRID lists what changed since then (one day earlier, to be sure), only for the hackathon teams and the teams they met |
| Download | only those matches, and the ones that had no result yet |
| A team met for the first time | its matches since 2025 come too |
| Write | the same rows, checks and log as a full update, but only for these matches. No old match is read again |
| Something fails | nothing is saved, the log says why, and the next night starts at the same moment |

It keeps no files, so it can run anywhere: it needs `DATABASE_URL`, `VAL_SCOUT_KEY`, and the programs `psql` and `zstd`.

`Dockerfile` is that job as an image, apart from the app's own `Dockerfile`: Railway starts it once a night, it ends by itself ([docs/deploy.md](../../docs/deploy.md)). Two updates at once cannot happen, also not from two computers: the lock is in the database.

The nightly loading does not decide two things, because they need all matches: whether a new GRID ID is a team or player we already know (the log says `NEW TEAM WITH A KNOWN NAME`), and new values for old matches after a change in `rows.py`. For these run `./update.sh grid` on the computer with the files, now and then. It refuses to run with files older than the database.

## Another server

Only the address changes, and an empty database is filled by the same command: `DATABASE_URL=postgresql://... ./update.sh`

## Files

| File | What |
| -- | -- |
| `migrations/versions/` | the tables: `0001_base.sql` is the whole design, every later change is one file |
| `views.sql`, `checks.sql`, `notes.sql`, `server.sql` | ready joins, data checks, usual notes, speed settings; read on every update |
| `metrics.toml`, `questions.sql` | the metrics, the questions of a team page |
| `rows.py` | which column comes from where |
| `sync.py`, `stage.py`, `finals.py`, `feed.py`, `pg.py`, `config.py` | the update |
| `grid_open_access_data_loading.py`, `reader.py`, `Dockerfile` | the nightly loading from GRID Open Access |
| `metrics.py`, `questions.py`, `serve.py`, `page.html` | the test page |

The match files are not here: what was read from them is in `database-files/vantage` beside the repositories (`DATABASE_FILES` can name another folder), and it can be made again. `data_loading.grid_ids` remembers which of our numbers belongs to which GRID ID. Only the update reads that table: no page and no API may show it. That folder and any copy of the database never go to git, and nobody outside the team may download them.
