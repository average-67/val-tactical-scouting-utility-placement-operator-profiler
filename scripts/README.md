# Scripts

What a person runs by hand. The app itself needs none of them: every night the [grid loader](../grid_loader/README.md) keeps the data fresh.

| Script | Why it exists | When to run it |
| -- | -- | -- |
| `load-data.sh` | fills the local database from the hackathon's files, GRID or its own dump | the first time, and after new files |
| `copy-data.sh` | copies a whole database that has the data | to skip the load, if you have an address to copy from |
| `fit_veto.py` | finds how much each reason counts in the map veto | after a change of those reasons |

## load-data.sh

```sh
scripts/load-data.sh
```

You need Docker, uv, and the hackathon's files in `../stl-hackathon-2026-grid-starter`. With your GRID Open Access key in `VAL_SCOUT_KEY`, it also asks GRID for all other matches of these teams. A folder `../grid-open-access` with saved answers is used when it is there. Where else the folders may be is in [data-pipeline.md](../docs/data-pipeline.md#two-ways-in-one-way-through).

1. It starts the PostgreSQL of `compose.yaml`, waits until it answers, and makes the tables.

1. It fills them:

   | The database | `vantage-db.dump` | What happens |
   | -- | -- | -- |
   | empty | there | the file is restored, in a minute |
   | empty | not there | `grid-loader load` reads the match files, in about 14 minutes |
   | filled | either | without a key, `load` writes what is new in the files; with a key, only the next step runs |

1. With a key, `grid-loader nightly` asks GRID. The first time it brings every match, in about half an hour; later only what changed.

1. `val-scout evaluate` tests our calls on the loaded maps, so that the Accuracy page has its numbers. The file `docs/evaluation.md` stays as it is.

1. It saves the database into `vantage-db.dump`. The file holds GRID's data: keep it on your computer, git ignores it.

What you write after the name goes to `grid-loader load`, for example `--hackathon <folder>`, and the dump is not used then. To start from the files again, delete `vantage-db.dump` and run `docker compose down --volumes`.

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
