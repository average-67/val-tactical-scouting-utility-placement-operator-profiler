# GRID loader

Fills the database of `DATABASE_URL` with matches from GRID.

| Command | What it does |
| -- | -- |
| `grid-loader nightly` | loads what GRID changed since the last good update; needs `VAL_SCOUT_KEY` |
| `grid-loader load` | loads every match file of this computer (`STL_DATA_DIR`, `GRID_OA_DIR`) |
| `grid-loader plan` | says what `load` would change, and writes nothing |
| `grid-loader migrate` | makes the tables and views, or brings them up to date |

| Folder in `src/grid_loader/` | What it does |
| -- | -- |
| `grid/` | asks GRID: the list of matches, the open fields, the last state of a match |
| `read/` | reads the hackathon files and GRID's answers |
| `rows/` | turns what was read into rows with our own numbers |
| `database/` | puts the rows into temporary tables, compares, writes, checks, keeps the log |
| `data/` | names, countries, leagues, maps, agents and abilities that GRID does not send |

A match is new, changed, gone or the same. Only the first three are written, in one transaction with `database/sql/checks.sql`: a failed check saves nothing. An update that would remove more than 1% or change more than 10% of the played matches stops; `--accept "reason"` lets it through. One update runs at a time.

```
uv run pytest grid_loader/tests
```

The tests use invented matches and a throwaway PostgreSQL server.
