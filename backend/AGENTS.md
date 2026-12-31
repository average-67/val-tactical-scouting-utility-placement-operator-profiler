# AGENTS.md (backend)

The API: FastAPI over the PostgreSQL database in [database/](../database). How the parts fit together is in [docs/architecture.md](../docs/architecture.md), the settings are in [docs/deploy.md](../docs/deploy.md).

## Structure

`src/val_scout/`, from the outside in. Imports point down this list only; `tests/unit/test_import_rules.py` checks it.

| Folder | Holds |
| -- | -- |
| `cli.py` | the commands `serve`, `evaluate`, `openapi` |
| `api/` | `app.py` (`create_app`), `routes/` (one module per area), password and rate limit (`guard.py`), error answers, the cache of answers |
| `evaluate/` | one module per test; `evaluation.py` runs them, `markdown.py` writes `docs/evaluation.md`, `walk.py` says which games are history for which |
| `services/` | one module per page: `build(store, team, window, ...)`. `live.py` holds the data of the current load, `answers.py` the list of questions, `slices.py` the filters of one request; `spots/`, `operator/` and `veto/` hold the larger features |
| `dao/` | all SQL: `tables.py` (the views of schema `api`), `store.py` (a reader that keeps what it read), `reads/` |
| `schemas/` | the Pydantic models of the answers; every code is in `enums.py` |
| `core/` | rules and arithmetic without a database: abilities, weapons, places on a map, windows, shares, ratings |
| `data/` | which teams have a logo, the names of places on each map, and the last saved accuracy |

## Rules

- A share is a `Share` (`count` of `total`). Every other number sits beside the games behind it.
- No function reads a game that started at or after the moment it speaks about.
- Windows are patches, events and seasons, never day counts.
- The API returns values and codes, never sentences.
- No GRID IDs in any answer: teams and players by name, series by `date-team-team`.
- `evaluate` reads only games with a timeline: GRID's terms allow no fitting or testing on Open Access.

## Code

- No comments and no docstrings. The exception is text that `/api/docs` shows: each model in `schemas/` has one line, each field a `description`, each route a `summary` and a `description` that starts with the coach's decision.
- Fix ruff findings; a `noqa` or an ignore needs a very good reason.
- Records are frozen dataclasses or Pydantic models. Answers extend `Out`, request bodies `In`.
- A view the API reads is in `database/sql/api.sql` and in `dao/tables.py`; `tests/integration/dao/test_tables.py` compares them.

## API

- Resources first, plural, in the path (`/api/teams/{team}/players`). Window, map and opponent are query parameters. Kebab-case paths, snake_case JSON, no version: the contract is the version.
- 404 for something unknown or no games, 422 for wrong parameters, 401 and 429 from the guard. Every error is `ErrorOut {code, params}`.
- After a change of a model or a route: `uv run val-scout openapi`, then `npm run api` in `frontend/`.

## Tests

- `tests/unit`: functions over small inputs, no database. `tests/integration`: services, evaluation and the API over a throwaway PostgreSQL server.
- `support/world.py` builds a small league in code. No test reads real data.
- `initdb` and `pg_ctl` must be on the path, or set `TEST_DATABASE_URL` to a server the tests may use.

Run from the repository root: `uv run pytest backend` · `uv run ruff check --fix` · `uv run ruff format` · `uv run ty check`
