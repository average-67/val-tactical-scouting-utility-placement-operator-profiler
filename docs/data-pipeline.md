# Data pipeline

`grid_loader` fills the database. It runs, writes what is new and stops. The code is in [grid_loader/](../grid_loader).

```mermaid
flowchart LR
  files(["Match files<br/>on this computer"])
  api(["GRID's API<br/>every night"])
  read["read<br/>one form for both"]
  rows["rows<br/>our own numbers"]
  staging["temporary tables<br/>compare fingerprints"]
  write["write<br/>only the difference"]
  checks{"checks<br/>all zero?"}
  db[("the new data<br/>is live")]
  files -->|load| read
  api -->|nightly| read
  read --> rows --> staging --> write --> checks
  checks -->|yes| db
```

## Two ways in, one way through

| Command | Reads | Used for |
| -- | -- | -- |
| `grid-loader load` | all match files in two folders | the first fill, and a fill by new rules |
| `grid-loader nightly` | from GRID, what changed since the last good update | every night, and by hand to catch up |
| `grid-loader plan` | the same files as `load` | to see what `load` would change; it changes no match |

`load` looks in two folders next to the repository:

| Folder | What it is | Needed | Another place |
| -- | -- | -- | -- |
| `../stl-hackathon-2026-grid-starter` | the hackathon's files, with everything that happened inside a game | yes | `STL_DATA_DIR` or `--hackathon` |
| `../grid-open-access` | saved answers of GRID Open Access: many more games, final numbers only | no | `GRID_OA_DIR` or `--open-access` |

Without the second folder, `load` brings only the hackathon's matches. The first `nightly` after it, with a key, asks GRID for every other match of these teams and gives the same tables as the folder. After that, do not run `load` without the folder again: it would see the matches from GRID as removed, and refuse. `nightly` needs a database that `load` has filled once, because it asks for the teams it finds there.

## How the difference is found

1. Every match becomes a set of rows in temporary tables.
1. Each match gets a fingerprint: a hash over all of its rows. The fingerprint of the last load is in `data_loading.match_hashes`.
1. A match is **added**, **changed**, **removed** or **unchanged**. Only a full load can remove one, because only a full load sees every match.
1. The first three are written. Unchanged matches are not touched, so running `load` twice writes nothing the second time.

Lists, rows, IDs, checks and the log entry are saved in **one transaction**. The API sees the old data or the new data, never something in between. Only one update runs at a time.

## When a load is refused

A load stops and changes nothing if something looks wrong:

- It would remove more than 1% of the played matches, and more than 10.
- It would change more than 10% of them, and more than 10, although our own rules are the same as last time.
- The database was updated from GRID after the files were saved, so the files are older than the data.
- One of the [checks](database.md#checks) finds a wrong row.

The message says why. The first three can be let through by a person: `--accept "reason"`. The reason is kept in the log.

## The nightly run

1. It asks GRID for the matches of the teams we know that changed since the last good update, with one day of overlap.
1. It asks again for matches that were planned or not finished, for up to 30 days.
1. It downloads the final state of each match that has started. A match that cannot be read is named in the log and tried again the next night.
1. When one of our teams meets a team for the first time, that team's matches since 2025 are loaded too.

A night that fails leaves the last good data in place, and the next one starts from the same moment.

## Who is who

- **Two sources, one set of tables.** `games.source` says where a game came from. If both sources have the same match, the version with the events is kept. In 368 of 368 maps that both have, the score is the same.
- **Teams.** Two teams of one club that play at the same time are two teams. A club that comes back under a new ID after its last match is the same team. The full load decides this, because it sees every match. The nightly run only reports a known name under a new ID.
- **Players.** One player spelled in two ways is one player, with the latest name.
- **Facts GRID does not send**, such as a team's league or a player's country, are in [data/](../grid_loader/src/grid_loader/data). They come from Liquipedia, Logopedia and vlr.gg, and are refreshed by hand. A player's region follows the country, a team's region follows its league.

## Reading GRID's files

- A feed is one `.jsonl.zst` file per series, up to about 1 GB unpacked, so it is read as a stream.
- `seriesState` is complete only when `includesFullState` is true. A partial state is merged into the last full one by ID; a missing field is not a deletion.
- An event type reads `actor-action-target`. A `!` before the action takes back an earlier event, as in `series-!started-game`.
- Only games with `session_valid = True` count. Positions are in centimetres.
- What a player holds is reliable in the full state at `round-ended-freezetime`. The full state at `game-ended-round` tells the charges each player had left.
- Some ultimates hardly ever show as a cast. A used one is read from `ultimatePoints`, which falls when it is used. One in the last round of a half can stay unseen.
- `val-ability-supplements/` has the exact position and aim of each cast, joined by the ID of the event. It gives where the player stood, not where the ability landed.
- Not every entry there is a use. When a round is over, the game gives all players their abilities back, and the file lists that too: those entries have no event in GRID (`in_grid` is false), so we leave them out. In the buy phase an ability that is sold back, or a trap that is picked up again, looks like a use as well. So of the buy phase we keep only what stays on the map, such as traps, turrets and walls: `setups` in [abilities.json](../grid_loader/src/grid_loader/data/abilities.json). Of those, [buy_phase.py](../grid_loader/src/grid_loader/read/feed/buy_phase.py) leaves out what came back: the player's credits and equipment are worth more again by its price, or a free one has its charge again.
- Positions come five times per second, in VCT Americas 2025 once per second.

## GRID Open Access

Results, agents, vetoes and final numbers of many more games, without the timeline.

1. Register at `riot.grid.gg/register`, one account per person.
1. Give the loader your key in `GRID_KEY`. Never put it in a file, a log or a prompt. On Railway it is a sealed variable, and its owner enters it.

GRID's terms for this source:

- No raw or bulk form leaves our own private database (5.2).
- AI tools may process it only on a business or enterprise plan with no training rights (8.2).
- No model is fitted or evaluated on it without GRID's written approval (8.3). So everything with learned weights or tuned settings reads the hackathon's files only. All other tests read every match.
- Where the app shows it: "Official Riot Esports Data powered by GRID" with GRID's logo, and a line that the product is not endorsed or sponsored by Riot Games or GRID.
- Delete the data when access ends.

## What may be shown

GRID's hackathon licence forbids sharing the data (3(a)) and allows results, statistics and charts in a demo (4(b)). A single match, a match history and a replay may be shown too. GRID files, raw events and GRID IDs may not.

- Teams are named by a slug and players by their public handle. GRID IDs stay in the schema `data_loading`.
- Map answers count places on a coarse grid of at most 20 by 20 squares.
- No endpoint gives events or positions in bulk.
- Neither source is ever in this repository. A commit hook refuses GRID files.
