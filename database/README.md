# Database

The tables and views of Vantage's PostgreSQL database. The API reads them, `grid_loader/` fills them.

| File | What it holds |
| -- | -- |
| `migrations/versions/` | the tables, one step after the other (Alembic) |
| `sql/views.sql` | what is counted from the tables: made new by every run |
| `sql/api.sql` | the views and functions the API reads, in the schema `api` |
| `sql/server.sql` | settings of the server for this database |
| `sql/checks.sql` | what must be true after every load: each row counts what is wrong, 0 is right |
| `src/vantage_database/` | `migrate(url)`, and a throwaway server for tests |

Schemas: `public` has teams, matches, games and their numbers; `events` has what happened inside a hackathon game; `raw` has GRID's own final numbers; `data_loading` has the log of the loads and the GRID IDs behind our own numbers. GRID IDs are in no other schema.

```
DATABASE_URL=postgresql://… uv run python -m vantage_database
```

To change a table, add the next file in `migrations/versions/`. To change a view, edit its file in `sql/`.

```
uv run pytest database/tests
```
