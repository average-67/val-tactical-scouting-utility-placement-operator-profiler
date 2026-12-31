# GRID loader

Fills the database of `DATABASE_URL` with matches from GRID.

| Command | What it does |
| -- | -- |
| `grid-loader nightly` | loads what GRID changed since the last good update; needs `VAL_SCOUT_KEY` |
| `grid-loader load` | loads every match file in `../stl-hackathon-2026-grid-starter` and, if it is there, `../grid-open-access`; `--hackathon` and `--open-access` name other folders |
| `grid-loader plan` | says what `load` would change, and writes nothing |
| `grid-loader migrate` | makes the tables and views, or brings them up to date |

| Folder in `src/grid_loader/` | What it does |
| -- | -- |
| `grid/` | asks GRID: the list of matches, the open fields, the last state of a match |
| [`read/`](src/grid_loader/read/README.md) | turns the hackathon's files and GRID's answers into one form |
| `rows/` | turns what was read into rows with our own numbers |
| `database/` | puts the rows into temporary tables, compares, writes, checks, keeps the log |
| `data/` | names, countries, leagues, maps, agents and abilities that GRID does not send |

To fill a local database, use [scripts/load-data.sh](../scripts/README.md#load-datash). How a load finds the difference, what it refuses and what GRID's terms say is in [docs/data-pipeline.md](../docs/data-pipeline.md).

```
uv run pytest grid_loader/tests
```

The tests use invented matches and a throwaway PostgreSQL server.
