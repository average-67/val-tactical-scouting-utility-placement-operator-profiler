---
name: evaluation
description: Test again which habits repeat after any change to backend/src/val_scout/evaluate/ or to a number a flag or a forecast uses, and decide whether to keep it. Use when a rule, a window or an input of a flag changes.
---

# Evaluation

1. Run `uv run val-scout evaluate`, one run at a time. It tests each team's earlier maps on its later ones, writes `docs/evaluation.md` and saves the result in the database.
1. Compare every changed row with the version in git.
1. A habit is a flag only if its row says `repeats`. A row that says `history` is shown as a record of what happened, never as advice.
1. A forecast must stay above the plain guess in its row.
1. Report the rows before and after with their counts, such as `75% (3702/4916 maps)`.

GRID data stays on this computer: never paste feed content or IDs into a prompt, a commit or a pull request. Results and statistics are fine.
