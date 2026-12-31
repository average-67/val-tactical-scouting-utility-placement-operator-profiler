# Scripts

What a person runs by hand. The app itself needs none of them: every night the [grid loader](../grid_loader/README.md) keeps the data fresh.

| Script | Why it exists | When to run it |
| -- | -- | -- |
| `load-data.sh` | fills the local database from GRID's files | the first time, and after new files |
| `copy-data.sh` | copies a whole database that has the data | to skip the load, if you have an address to copy from |
| `fit_veto.py` | finds how much each reason counts in the map veto | after a change of those reasons |

## load-data.sh

```sh
scripts/load-data.sh
```

You need Docker, uv, and the hackathon's files in `../stl-hackathon-2026-grid-starter`. A folder `../grid-open-access` with saved GRID Open Access answers is used when it is there. Where else the folders may be is in [data-pipeline.md](../docs/data-pipeline.md#two-ways-in-one-way-through). What you write after the name goes to `grid-loader load`, for example `--hackathon <folder>`.

1. It starts the PostgreSQL of `compose.yaml` and waits until it answers.
1. `grid-loader load` makes the tables if they are missing, reads the files, compares them with the database and writes only the difference. The first time that is everything, 15 to 25 minutes. Run again without new files, it compares for about as long and writes no match.
1. `val-scout evaluate` tests our calls on the loaded maps, so that the Accuracy page has its numbers. The file `docs/evaluation.md` stays as it is.

A running app shows the new data within five minutes.

## copy-data.sh

```sh
scripts/copy-data.sh postgresql://user@host/database
```

**It deletes the local database first.** The one it copies from is only read. You need Docker, and `pg_dump` 18 on your computer. It takes about a minute.

1. It starts the local PostgreSQL, drops the database `vantage-db` and makes it empty.
1. It streams a dump of the other database into it. No file is written.
1. It brings the tables and views to the version of this folder, and restarts the API.

The data is GRID's: copy it only between our own private databases, see [what may be shown](../docs/data-pipeline.md#what-may-be-shown).

## fit_veto.py

```sh
DATABASE_URL=postgresql://vantage@127.0.0.1:5434/vantage-db uv run --with numpy python scripts/fit_veto.py
```

1. It reads the vetoed series of the hackathon's files from before July 2025, each with only the series and maps before it.
1. For each ban, pick and decider it looks for the weights that put the map that was taken highest.
1. It prints them. Copy them to `WEIGHTS` in `backend/src/val_scout/services/veto/form.py` and run `uv run val-scout evaluate`, which tests them on the later series.
