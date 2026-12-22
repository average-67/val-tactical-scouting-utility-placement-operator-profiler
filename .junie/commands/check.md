---
description: Run every check this repository's CI runs, in order, and report the first failure.
---

Run, from the repository root, stopping at the first failure:

1. `uv run pytest -m "not e2e"`
1. `uv run val-scout openapi --check`
1. `uv run prek run --all-files`
1. `npm --prefix frontend run lint`
1. `npm --prefix frontend run format:check`
1. `npm --prefix frontend run build`
1. `npm --prefix frontend test`

Report each step as passed or failed, with the failing output. Change nothing.
