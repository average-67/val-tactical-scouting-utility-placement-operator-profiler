# API changes (v2 simplification)

For the frontend owner. Export version 81 (80 for the rows above the per-answer diet). Every old field and its new place, route by route. `contract/openapi.json` is regenerated; the LoL app has the same names for the same ideas.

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
| `GET /teams/{team}/maps/utility` | New row filters `kind` (placeable, recon, smoke, wall, stall, flash, other) and `role` (duelist, initiator, controller, sentinel); they narrow the cells. Each cell row has a `callout` column (index into `names.callout`, the nearest named place). New kind `wall` (`shear`, `fast-lane`, `blaze`, `high-tide`) also in `/spots` `cls`. Cell rows add `rounds` (rounds with a cast of the ability in the cell) and `total` (the team's rounds on the map on that side), the share `rounds` of `total`; `count` stays the casts. New `stacked[]` `{side, area, kind, rounds {count,total}}`: rounds with 3+ setup casts of one kind (not other or ultimate) from one callout area, of the team's rounds on that side; a record (the tested MV-5 rule is per map and side, not per area, so no accuracy row is claimed); `side` and `kind` narrow it, `agent`, `role` and `ability` empty it. `stacked_rounds` `{count,total}`: the tested MV-5 rule as engine-val counts it, defense rounds with 3+ placeable casts anywhere on the map (no passive or ultimate slot, not before the round clock), of the team's defense rounds on the map; its `/accuracy` row is `stacked_placeables` (holds_up, 317 of 3676 v 350 of 3676); a side, kind, agent, role or ability cut other than defense or placeable zeroes it. New `by_time[]` `{start, end, kind, rounds_with {count,total}, rounds_two_plus}`: rounds with a cast of the kind in 0-5, 5-10, 10-15, 15-20, 20-40, 40-60 and 60-100 s (windows with none are left out; `rounds_two_plus` is for smoke only), of the team's rounds on the map; a record. New `smoke_by[]` `{seconds, rounds}` for 10, 20, 30 and 45 s: rounds whose first smoke was cast by then, the tested call (`smoke_by_window`, holds_up, 25953 of 30056 v 25982 of 30056); it reads blaze and high-tide as smokes, as the test did. New `combos[]` `{combo, rounds}` over the team's rounds with a utility cast: `flash_wall` (flash and wall within 3 s, tested: `wall_flash_combo`, holds_up, 107 of 7511 v 70 of 7511), `flash_combo` (flash_wall or flash_smoke, tested: `flash_combos`, holds_up, 3118 of 7511 v 3209 of 7511), `flash_smoke` and `wall_smoke` (records) and `flash_chain` (two flashes within 2 s: a record, its test failed, `flash_chain` record_only). The tested combos read walls as barrier-orb, shear, blaze and high-tide (not fast-lane), as the test did. A side, agent, role or ability cut empties all three; a kind cut narrows `by_time` and empties the other two. `/habits` `utility_5` is not dropped here. |

| `GET /teams/{team}/habits` | `Habit` loses `evidence`, `test`, `strength`, `shrunk`, `recent`. The result per habit is `/accuracy` `habits[]`. New `bonus {buys {eco,half,full}, won, league_buys, league_won}`: the round after a won pistol (rounds 2 and 14), buy kind counts and win of the team's rounds after a won pistol, with the league beside; a record, no accuracy row (the tested rule is a shrunk rate, not these counts). Null with `side` or `comp`. `light_buy` stays the one record row after a lost pistol (failed test, no claim). New `macro {first_kill_before_20, plant_before_40}` as Shares over the team's attack rounds (a record; null with `side` defender or `comp`). New `seen_most[] {label, count, total}`: up to 6 rows composed at request time from the stored habits, `/operator` and (with `map`) `/spots` answers of the same window and map, rows under 8 kept out, biggest share first; a record. | | `GET /teams/{team}/maps/utility` | New row filters `kind` (placeable, recon, smoke, wall, stall, flash, other) and `role` (duelist, initiator, controller, sentinel); they narrow the cells. Each cell row has a `callout` column (index into `names.callout`, the nearest named place). New kind `wall` (`shear`, `fast-lane`, `blaze`, `high-tide`) also in `/spots` `cls`. Cell rows add `rounds` (rounds with a cast of the ability in the cell) and `total` (the team's rounds on the map on that side), the share `rounds` of `total`; `count` stays the casts. New `stacked[]` `{side, area, kind, rounds {count,total}}`: rounds with 3+ setup casts of one kind (not other or ultimate) from one callout area, of the team's rounds on that side; a record (the tested MV-5 rule is per map and side, not per area, so no accuracy row is claimed); `side` and `kind` narrow it, `agent`, `role` and `ability` empty it. `stacked_rounds` `{count,total}`: the tested MV-5 rule as engine-val counts it, defense rounds with 3+ placeable casts anywhere on the map (no passive or ultimate slot, not before the round clock), of the team's defense rounds on the map; its `/accuracy` row is `stacked_placeables` (holds_up, 317 of 3676 v 350 of 3676); a side, kind, agent, role or ability cut other than defense or placeable zeroes it. | | `GET /teams/{team}/spots` | `Spot` loses `evidence`, `test`; `concentration`, `check` and `aim` lose them too. | | `GET /teams/{team}/veto`, `/veto/plan` | `VetoOut` loses `thin`; `VetoFollow`, `VetoUsual`, `VetoStep` lose `evidence`, `test`. | | `GET /teams/{team}/overview`, `/history`, `/maps/operator`, `/review`, `/replay`, `/win-chance` | `evidence` and `test` gone; `Rate` is `Share` in every field. | | `GET /teams/{team}/filters` | `scope` becomes `window` and `games`; `windows[]` loses `thin`. | | `GET /teams/{team}/matchup` | New optional `map`; with it `difference[]` `{cell, callout, them, us}`: per cell and `side` where either team casts utility, each team's `Share` of rounds with a cast of any ability there over its rounds on that side (the layer's new `cells_any[] {cell, side, rounds}`), composed from both teams' stored `/maps/utility` layers; `them` is `team`, `us` is `opponent`; no verdict. Empty without `map`. | | `GET /teams/{team}/matchup`, `/sheet` | As above (`window`, `games`; nested shares are `Share`). |

## Flash duels (S3)

| Route | Change |
| -- | -- |
| `GET /teams/{team}/overview` | New `duels` `{with_flash, without_flash}` (each `{count,total}`): the first kill of each round as the team's duel (won when the team killed first), with or without a flash cast by a teammate in the 2 s before it; a record (history `overview_duels`, a league fact: no test). |

## Series board and possession (S9)

| Route | Change |
| -- | -- |
| `GET /teams/{team}/veto` | New `board[]` `{map, picked, left}` (each `{count,total}`): per map, series where either team picked it and series where it was left over as the decider, of the vetoed series that ran to a decider; a record (too few games to test). |
| `GET /teams/{team}/operator` | `by_map[]` rows add `changes_hands` `{count,total}`: maps of that name where more than one player held the Operator, of maps of that name where anyone did; a record (the shift rate did not hold up as a forecast). The top-level `changes_hands` is unchanged. |

## Kept

`/flags`, `/sheet` and `Spot.aim` keep their names. `/counters` still carries `first_ban` through `flags` (its move to `/veto` is not done yet).

## Per-answer diet (W0.5, export version 83)

Each field was kept only when a coach question needs it. The LoL app has the same names for the same ideas.

| Route | Gone | Changed or added |
| -- | -- | -- |
| `GET /teams/{team}/overview` | `buys` (the nine buy pairings, the opponents' chain), `economy[]` `loadout_from`, `loadout_below` | `pistol {pistol, conversion, bonus}` (the team's pistol rounds, the round after a won pistol and the one after) replaces `buys.team.chain`. `record`, `maps`, `sides`, `economy`, `rounds`, `maps_played` stay. |
| `GET /teams/{team}/habits` | `seen`; the habits `operator_gun_buys` and `utility_5` | `league` is null for `light_buy`, a record with no league figure. `pace`, `trade`, `post_plant`, `spacing`, `pistol`, `comp` stay. The Operator rounds in half and full buys are `gun_buys` on `/operator`. |
| `GET /teams/{team}/players` | `traits[]` (`survived_per_round`, ranks, `Trait`) | `operator_survival: Share or null` (rounds not killed in, of rounds holding the Operator; null with `map`) and `league_operator_survival: Share or null` per player. |
| `GET /teams/{team}/operator` | `pickups_precise`; `by_agent[]` and `by_player[]` `by_buy` | Added `gun_buys {attacker, defender}` (rounds held in a half or full buy, null with `agent` or `player`) and the league figure as plain shares: `league_hold {attacker, defender}`, `league_gun_buys`, `league_won_with`, `league_won_without` (every other team in the window and map; they come back from the old `buy_league`) and `weapons[].league` (from `weapon_league`: held, every other team). With `agent` or `player`, top-level `by_buy` is `{}`. With `opponent` the league is counted over that slice's games only. |

Not in these four answers, left for later: the "repeats" wording of `Spot.habit`, the `/maps/operator` windows and the `/veto/plan` first ban.

## W0.4: routes and filters

Export version 82. The LoL app has the same names for the same ideas.

| Route | Change |
| -- | -- |
| `GET /teams/{team}/replay?series=` | Now `GET /teams/{team}/replay/{series}` (404 `not_found` for a series without a replay). The index is gone: `/history` rows carry `replay`. |
| `GET /teams/{team}/review?series=` | Now `GET /teams/{team}/review/{series}`. The index is gone: `/history` rows carry the new `review` flag. |
| `GET /teams/{team}/win-chance` | Removed. `/matchup` `win` has `chance`, `ready`, `records` and `accuracy` (the `win_estimate` row of `/accuracy`, `win_estimate_under_ready` when not `ready`). `band` is gone with the bands. |
| `GET /teams/{team}/filters` | `seasons`, `events`, `patches` as `{value, maps}`, `maps` `{value, maps}`, `agents` and `players` `{value, maps}` (row filter values), `opponents` `{value, maps, by_map[{value, maps}]}`. Gone: `windows`, `meta`, `unavailable`, `sides`, `slices`, `weapons`, `teams_with_maps`, `played` (now `maps`), `also`, `kind`, `first`, `last`. `patches` are the bare patch windows (`patches-<first>-<last>`), not single patches. |
| `GET /countries` | Not served (country is on `/players` and `/teams`). |
| `GET /teams` | Unchanged: plain `played` and `series` counts. |

Filters: game filters (`window`, `map`, `opponent`) narrow the maps behind an answer; row filters (`side`, `agent`, `ability`, `player`) narrow its rows; one a route cannot apply is 422.

## M7: Operator windows on the minimap

| Route | Gone | Changed or added |
| -- | -- | -- |
| `GET /teams/{team}/maps/operator` | the "setups repeat weakly" wording (history only) | each `windows[]` item has `cells[] {cell, callout, rounds: Share}` (the five cells defense holders stood in most often in that 20 s window, `total` = the team's defense rounds on the map; empty for the Marshal, Odin and in `league`) and `no_operator_alive: Share` (defense rounds with no holder position in the window; 0 of 0 in `league`). Cells are counts per cell, never positions per round. |

## Weapon tiers and last holder (golden M5, M6)

| Route | Added |
| -- | -- |
| `GET /teams/{team}/operator` | `tiers[] {tier, held, won, by_side, league_held}`: `tier` is `sidearm`, `smg`, `shotgun`, `rifle`, `sniper` or `heavy` (a player's primary weapon at the end of the buy phase, else the sidearm). `held` is rounds with at least one player on the tier over the team's rounds; `won` rounds won over those rounds. Operator answers only (empty for other weapons and with `agent` or `player`). `last_holder[] {agent, player, maps, last_map_holder}`: per agent, the player with most rounds on it on the team's latest map where that agent's player held the weapon. A record, not a forecast. |

`/operator` also has `holder_agents[] {agent, rounds, maps}`: the league's Operator rounds per team map with a holder where the agent was in the lineup (every team in the window, all maps), highest rate first. At agent select the player on the highest listed agent in the map's lineup holds it most (the tested rule, `operator_holder_at_agent_select` in `/accuracy`). Operator answers only.

## M9 and M10: map readiness and between maps

Records only, no test behind them. The LoL app does not have these.

| Route | Added |
| -- | -- |
| `GET /teams/{team}/veto/plan` | `readiness[]` `{map, lines_held}`: the team's stored sheet lines per map of the plan's pool (else per reviewed map) that held in the next series, as a share. The first ban no longer says it repeats: it did worse than "same as last time", so it is history like the other steps. |
| `GET /teams/{team}/overview` | `between_maps {after_lost_map_pick[], half_lead_held}`: `after_lost_map_pick` rows `{map, count, total}` (the map played right after a lost one), `half_lead_held` a share (maps won of maps led after 12 rounds). `timeout_after_3_lost` is left out: the `timeouts` table has no team column, and the build database predates it. |

## Compositions (M14)

Self-scouting is choosing Cloud9 as the team; no field or route marks it.

| Route | Change |
| -- | -- |
| `GET /teams/{team}/filters` | `comps[] {value, maps}`: the compositions the team played (five agents, alphabetical), on `map` when given. Needs a re-export. |
| `GET /teams/{team}/habits` | New row filter `comp` (a value of `comps`); no other route takes it. Narrows stored rows only: keeps the comp habit when it is the top comp. |

## Sheet findings (M15)

| Route | Change |
| -- | -- |
| `GET /teams/{team}/sheet` | `findings[] {map, label, count, total}`, flat, per map of `maps` in order: most used utility kind and area, the Operator's first forward window, sheet lines that held in later series, the next pick after a lost map, the top stacked area, and the setups. Plain record wording, none marked tested; a line is left out without its answer. Composed from stored answers (`operator_timing`, `maps_utility`, `review` are read in addition); no re-export needed. The LoL `/sheet` has no `findings`. |
| `GET /teams/{team}/history` | map rows had no rounds |

## Lurk profile and late maps (S5, S8)

| Route | Change |
| -- | -- |
| `GET /teams/{team}/players` | Each player has `lurks {rounds: Share, map, callout}` (null without a position sample): attack rounds he stood 30 m or more from the mean of the other attackers alive (4 or more alive) at 20, 40 or 60 s, with the game place name of where he first stood that far out most often. A record: the tested lurker rule (who lurks in a map and side) is not reproduced, so no `/accuracy` row. Needs a re-export. |
| `GET /teams/{team}/operator` | `by_map_number {early, late}`: Shares of full-buy rounds with the Operator held on maps 1-2 and on map 3 and later. A record, no `/accuracy` row. Null with `agent` or `player`. |

## Golden align (VAL)

Same shapes and names as the LoL app.

| Route | Change |
| -- | -- |
| Every team answer (`window` at the top level, `/filters`, `/history`, `/matchup`, `/sheet`, ...) | `window` is an object `{key, kind, season, event, patches}`, not a string. `key` is what `window=` takes to ask again (the old string). `kind` is `all`, `season`, `event`, `meta`, `range`, `season_range`, `event_range` or `last`; `season` is the year when the window is cut to one; `event` is the event slug when cut to one (VAL has no separate event name); `patches` is `[first, last]` for a patch range, else empty. Show `window.key` where the string was shown. |
| Every `/api/teams/{team}/...` route | A filter the route does not declare (`window`, `map`, `opponent`, `side`, `agent`, `ability`, `kind`, `role`, `comp`, `player`, `spot`) is refused: 422 `invalid_request` with params `{field, reason: "filter_not_applicable"}`, not ignored. The answer cache never serves such a request from memory and never keeps the error. |
| `GET /teams/{team}/flags` | No change: `kind`, `subject`, `count`, `total`, `league` already match the LoL names. `side` stays (VAL only: the Operator hold is per side). LoL's `value` and `league_value` are for measures; VAL flags are all counts, so they are not added. |
| `CheckKey` | Removed: `FeatureNote.key` is a plain string (an accuracy `kind`, or `habit.<habit>`); only the evaluation report uses it, never an answer. |

## Golden: composition filter dropped

| Route | Change |
| -- | -- |
| `GET /teams/{team}/filters` | `comps[]` removed. |
| `GET /teams/{team}/habits` | The `comp` row filter is removed (a `comp` query is no longer read). The `comp` habit row stays. Needs a re-export for `/filters`. |

## Golden: pipeline speed and scope

| Route | Change |
| -- | -- |
| `GET /teams` | Lists only the teams with a page: those with a game in `VAL_SCOUT_PAGE_EVENTS` since `VAL_SCOUT_SINCE`, and every team that played Cloud9 in that time (before: every team of the build). Answers and matchups are written for these teams on both sides. No field changed. |
| every answer, `/accuracy` | `VAL_SCOUT_SINCE` (default 2025-01-01) drops older games from `evaluate` and `export`. `VAL_SCOUT_QUICK=1` presets this year and Cloud9's league plus the internationals. The win-chance scale is refitted once per day, not after every game, so `/rating` fits and win chances move slightly. `EXPORT_VERSION` is not bumped. |

## Map arrows, estimated walls, kill angles and hit cells (export version 90)

| Route | Change |
| -- | -- |
| `GET /teams/{team}/spots` | `Spot.aim` adds `to_cell`: the cell 15 m along the mean aim (the cell `toward` names), counted like `Spot.cell`; null when the aim is mostly up or down. `Spot.aim` adds `wall {from_cell, end_cell, length_m, evidence}` for Phoenix's Blaze only: a straight line from the spot along the mean aim for `length_m` (20 m, the 90th percentile of how far along the aim damaged victims stood). `evidence` is always `estimated`: the data never shows where the wall landed. Other walls (Toxic Screen, High Tide, Fast Lane) have no checked length and draw none. |
| `GET /teams/{team}/maps/operator` | New `angles[] {side, from_cell, to_cell, kills {count,total}, series}`: per side, the 8 most frequent angles of the team's Operator kills on the map (killer cell to victim cell, 3+ kills from 2+ series), most kills first; `total` is all the team's Operator kills on that side with both ends on the minimap. Cells only, counted on the 10-cell grid `angle_grid` (not the layer's 20). Empty for any other weapon. A record; `/accuracy` `operator_kill_angle` tests the top angle. |
| `GET /teams/{team}/maps/utility` | New `hits[] {cell, side, ability, rounds {count,total}}`: per damaging ability, cell and side, the rounds in which it hurt an enemy standing in the cell, of the team's rounds with a cast of it on that side. Recorded damage, not an estimate. `side`, `ability`, `agent`, `role` and `kind` narrow it. `/accuracy` `utility_hit_cells` tests the team's top cells. |
| `GET /api/accuracy` | Two rows: `operator_kill_angle`, `utility_hit_cells`. |

## Golden: no last-N windows

| Route | Change |
| -- | -- |
| `GET /teams/{team}/filters` `windows[]` | `last-5`, `last-10` and `last-20` (kind `last`) are no longer listed. `WindowKind` loses `last`. |
| every team route with `window` | `window=last-N` is an unknown window: 404 `window_not_found`, like any other key not listed. Needs a re-export (`EXPORT_VERSION` 91). |
| every route with `opponent` | No `<last-N>>opponent` slice. |

## Round detail and the default window (export version 92)

- Features built from round detail count only games that carry it (GRID starter data), in their shares and in `games`; result-only Open Access games no longer sit in their denominators. Results, veto and the round and side records keep every game. Before this, a window of mostly Open Access games answered "0/417 rounds".
- New 404 code `no_round_detail` (`params`: `team`, `window`, `feature`, and the cut that was asked): the team has games in the window, none with round detail. Raised by `/operator`, `/maps/operator`, `/maps/utility` and `/spots`. The client says: "No round detail in this window: these games come from result-only data. Pick an earlier window."
- Unset `window` is `all` (all games in scope) on `/operator`, `/maps/operator`, `/maps/utility` and `/spots`, not the meta window. The other routes keep the meta window (decisions section 6: the tested default for comps, the veto, players and habits); `/filters` without `window` still lists the meta window, so pages for the four routes above pass `window=all` as their default.

## Round detail per map (export version 93)

- `/maps/operator`, `/maps/utility`, `/spots` and `/operator` with `map`: `games` counts the team's maps with round detail on that map, and a map with none answers 404 `no_round_detail` (`params` also name `map`), not an empty 200. The header results of a map page stay all games.
- `GET /teams/{team}/filters` `windows[].detail` and `GET /teams/{team}/overview` `maps[].detail`: of the maps played, those with round detail. The Operator, utility and spots pages open on the map with the most.

## Spike, aims to size, guns on the map (export version 103)

| Route | Change |
| -- | -- |
| `GET /teams/{team}/spike` | New. `maps[] {map, sides[]}`; per side: `planted`, `won` (rounds the team won after the plant; on defence, retakes) with `league` and `league_won`, `times[]` (before 30 s, 30 to 60 s, later), `sites[] {site, planted, league, won, spots[]}` with cells, and on attack `planters[]`. Rounds with round detail only. Takes `window`. |
| `GET /teams/{team}/spots` | `Spot.aim` adds `bearing` (degrees on the minimap image, 0 = right, 90 = down) and `pitch` (degrees above the horizon). Placed utility now has an `aim`. `metre`: one metre as a share of the minimap's width. |
| `GET /teams/{team}/maps/fights` | `cells[]` are named places, each drawn at its busiest cell, with `by[]` (up to 3 players and their agents). New `sight_lines[]` and `ranges[]` for every gun, and `metre`. |
| `GET /teams/{team}/maps/operator` | `sight_lines` moved to `/maps/fights`; `league_sight_lines[]` stays here. |

The composition filter stays out: of about 1,280 lineups a team played on a map since 2025, 707 were played in one game only, so most cuts would hold a single game. `/habits` with a map names the most played one with its count.

Place names: "Attacker side" and "Defender side" are dropped from five of them (Bridge on Fracture, Cave on Bind, Arches on Breeze, Water and Records on Pearl). Every site now stands at the middle of the recorded plants, so more spots near a site carry its name. An aim that points out over the edge of the minimap has `bearing` and `pitch` but `to_cell`, `toward` and `wall` null; before, it stopped the export.
