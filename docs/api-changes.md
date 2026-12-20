# API changes (v2 simplification)

For the frontend owner. Export version 80. Every old field and its new place, route by route. `contract/openapi.json` is regenerated; the LoL app has the same names for the same ideas.

## Everywhere

| Old | New |
| -- | -- |
| `Rate {x, n, unit, low, high, thin, hidden}` | `Share {count, total}`. The unit is the field name (`maps`, `rounds`, `held`, ...). Divide and grey a small `total` (under 8) in the client; the API no longer marks it. |
| `scope {window, played, map, opponent, side, agent, ability, player}` on every 200 | `window` and `games` at the top level. `games` is the team's maps behind the answer (in the window, on the map, against the opponent when set). The cut (`map`, `opponent`, `side`, ...) is not echoed: the client sent it. Same on `/filters` and `/history`. |
| `evidence` (`repeats`, `history`, `estimated`, `untested`) and `test` on answers | Gone from every answer. Read the result of the test from `/accuracy`. |
| `thin`, `hidden`, `strength`, `shrunk`, `threshold`, `low`, `high` | Gone. |

## Routes

| Route | Change |
| -- | -- |
| `GET /api/reference` | Replaced by `GET /api/accuracy`: `rows[] {kind, ours: Share, guess: Share, better, result}`, `habits[] {habit, side, result}`, `history_only[]` (kinds that are a record, with no test). `result` is `holds_up`, `record_only` or `too_few_games`. `ours` and `guess` are null when their totals differ (the spot tests) or there are no counts. Old `tests[]`, `buy_league`, `weapon_league`, `win_bands` are not served (the Operator league figure and the win-chance bands come back inside `/operator` and `/matchup` later in Wave 0). |
| `GET /teams/{team}/flags` | Now every tested call that held up: `flags[] {kind, subject, side, count, total, league}` with `kind` an `/accuracy` kind (`operator_hold`, `operator_agent`, `first_ban_in_event` in an event window, `protect_best_win_rate`, `protect_most_played`). Old `{subject, rate, league, map, side, why, threshold, evidence, test}` is gone. |
| `GET /teams/{team}/protect` | Removed. Its rows are `protect_*` flags in `/flags`. |
| `GET /teams/{team}/counters` | `flags[]` has the new flag shape; `counters[]` lose `evidence` and `test`. |
| `GET /teams/{team}/maps/site-read` | Removed (not useful for real analytics). |
| `GET /teams/{team}/players` | `follow_ups` removed. `Player` and `Trait` lose `evidence`, `test`; `Trait` loses `value` (divide `played`). |
| `GET /teams/{team}/habits` | `Habit` loses `evidence`, `test`, `strength`, `shrunk`, `recent`. The result per habit is `/accuracy` `habits[]`. |
| `GET /teams/{team}/maps/utility` | New row filters `kind` (placeable, recon, smoke, wall, stall, flash, other) and `role` (duelist, initiator, controller, sentinel); they narrow the cells. Each cell row has a `callout` column (index into `names.callout`, the nearest named place). New kind `wall` (`shear`, `fast-lane`, `blaze`, `high-tide`) also in `/spots` `cls`. |
| `GET /teams/{team}/spots` | `Spot` loses `evidence`, `test`; `concentration`, `check` and `aim` lose them too. |
| `GET /teams/{team}/veto`, `/veto/plan` | `VetoOut` loses `thin`; `VetoFollow`, `VetoUsual`, `VetoStep` lose `evidence`, `test`. |
| `GET /teams/{team}/overview`, `/history`, `/maps/operator`, `/review`, `/replay`, `/win-chance` | `evidence` and `test` gone; `Rate` is `Share` in every field. |
| `GET /teams/{team}/filters` | `scope` becomes `window` and `games`; `windows[]` loses `thin`. |
| `GET /teams/{team}/matchup`, `/sheet` | As above (`window`, `games`; nested shares are `Share`). |

## Kept

`/flags`, `/sheet` and `Spot.aim` keep their names. `/counters` still carries `first_ban` through `flags` (its move to `/veto` is not done yet).
