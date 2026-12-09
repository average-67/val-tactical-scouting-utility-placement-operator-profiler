---
description: Run every check this repository's CI runs, in order, and report the first failure.
---

Run, from the repository root, stopping at the first failure:

1. `uv run pytest backend -q`
1. `uv run val-scout openapi --check`
1. `uv run prek run --all-files`

Report each step as passed or failed, with the failing output. Change nothing.
