# API changes: team logos and countries

| Where | Old | New |
| -- | -- | -- |
| `/api/teams` `TeamEntry` | none | `country`, `region`, `colour`, `ink` (Liquipedia, CC BY-SA 3.0), `logo`, `logo_dark` (paths under `/logos`, null without a file) |
| `GET /api/countries` | the frontend's `player-countries.json` | `CountriesOut`: `source`, `fetched`, `players` (handle -> country code; Russia and Belarus left out) |
| `GET /logos/<file>` | logos built into the frontend | the host's logo folder (`VAL_SCOUT_LOGOS`), outside git |
| team `name` | GRID's name, `MIBR (1)` | without GRID's number; sister teams `MIBR · VCT Americas` (EXPORT_VERSION 79) |

# API changes: privacy-only data rules dropped (EXPORT_VERSION 64)

| Where | Old | New |
| -- | -- | -- |
| one-game rule, remainders, unit rule, `suppressed` table, map cell floor, held-back last-N windows | applied at export | removed; counts are served at any size, the statistical floors stay (`MIN_ROUNDS` 8, `NEAR_MIN_CASTS` 8, `PICK_LEAST`, `DECIDER_LEAST`) |
| 404 `below_privacy_floor` | one series or one map | removed; `no_games_in_window` and `not_recorded` stay |
| `Rate.hidden` | hid a count | always false, kept for the client |
| `/operator` `by_agent`, `by_player` | holders under `HOLDER_LEAST` (8) rounds left out | served with the thin mark |
| `/filters` `windows[].played`, `slices`, `sides` | counts of kept units of 2+ maps | counts of every valid map |
| last-N windows | only for teams with enough maps to clear the floor | every team with more than N maps |
| `/api/reference` veto evaluation | groups of one series not published | published |
| leak scan | one-game, remainder, date and per-game checks | forbidden keys (including round, t, evidence lists, game, series), IDs and UUIDs, grid 20 |

Merged from main at version 63 into the feature branch at 64. Evaluation counts move with the rule drop.

# API changes: one evidence marker

Every block that says what kind of statement it makes now carries two flat fields:

- `evidence`: `repeats` (a held-out test passed), `history` (counted from the record, no test passed), `estimated` (inferred or shrunk) or `untested` (a test exists but could not run).
- `test`: key of the test behind it in `/api/reference` `tests[].key` or `evaluation[].key`; null when none was run.

Old fields are replaced, not kept. `Rate` is unchanged (`thin` stays on it).

| Where | Old | New |
| -- | -- | -- |
| `Habit` (`/habits`) | `repeats: bool` | `evidence` (`repeats` or `history`), `test` (`habit.<habit>[.<side>]`) |
| `HabitDiff` (`/matchup` `habits`) | `repeats: bool` | `evidence`, `test` |
| `SheetMap.pistol`, `SheetMap.post_plant` | `Rate` | `{rate: Rate, evidence, test}` |
| `SheetMap.comp` | `list[str]` | `{agents: list[str], evidence, test}` |
| `SheetMap.chips`, `Chip` | list of `{field, repeats}` | removed; read `evidence` on each figure |
| `Spot.habit` | `theirs` / `standard` / `seen` | `evidence`, `test`: theirs = `repeats` + `spots_own`; standard = `history` + `spots_standard`; seen = `history` + null |
| `VetoFollow`, `VetoUsual` | prose only | `evidence` = `history`, `test` null |
| `VetoStep.verdict` | `habit` / `history` / `too_few` | `evidence`, `test`: habit = `repeats` + `veto_first_ban`; history and too_few = `history` (too_few has `map` and `rate` null) |
| `VetoPlanOut.team_verdict`, `opponent_verdict` | `habit` / `history` / `too_few` / `no_data` | `team_evidence`, `team_test`, `opponent_evidence`, `opponent_test`; `no_data` = null evidence |
| `Suggestion.evidence` (`/counters`, a `Rate`) | `evidence` | `sample` (the name `evidence` is the marker now) |
| `/api/reference` `habit_notes` | list of `{key: habit, side, repeats, test: statistic, ...}` | `tests`: list of `{key, evidence, statistic, ...}`; `key` = `habit.<habit>[.<side>]` (side only for pace, post_plant, spacing), then `spots_own`, `spots_standard`, `first_ban_in_event` |
| `RepeatNote.test` (statistic name) | `test` | `statistic` |
| `EvalRow.beats_league: bool` | `beats_league` | `evidence` (`repeats` when the gain's interval is above 0, `history` otherwise, `untested` with no interval), `key` (`veto_first_ban`, `veto_pick`, `veto_decider`, `first_ban_in_event`, `habit.comp`, `spots_own`, `spots_standard`) |

Every `test` in an answer is a `key` in `/api/reference` `tests`, or an `evaluation[].key` for the veto steps.

# API changes: evidence labels from the held-out tests, failed features removed (EXPORT_VERSION 38)

[features.md](features.md) lists every feature with its evidence and number.

| Where | Old | New |
| -- | -- | -- |
| `OverviewOut` (`/overview`) | no marker | `evidence` = `history`, `test` null; one marker for the record, maps and `economy` |
| `OperatorTimingOut` (`/operator/timing`, every weapon) | no marker | `evidence` = `history`, `test` null |
| `Counter` (`/matchup` `counters[]`) | no marker | `evidence` = `estimated` (caster-position proxy), `test` null |
| `Suggestion` (`/counters`) | no marker | `evidence`, `test`: `first_ban` = `repeats` + `first_ban_in_event`; the other rules = `history`, null |
| `CounterRule.eco_threat` | served | removed |
| `/counters` thresholds | `operator_hold` 40%, `operator_agent` 50% | 40%, 40% |
| `GET /api/maps/{map_name}/outline` (`OutlineOut`, `LabelEntry`, `CalloutEntry`) | served | removed; `Frame` stays on every layer |
| `/api/reference` `outline_labels`, enum `OutlineLabel` | served | removed |

# API changes: the likely Operator holder by agent (EXPORT_VERSION 39)

| Where | Old | New |
| -- | -- | -- |
| `OperatorOut.main_holder` (`/operator`, `weapon=operator` and `outlaw`) | the player with the most held rounds | the player whose main agent (most maps in the window) holds the weapon most league-wide; ties by handle; still null when nobody held it or the most-rounds player is under the player floor |
| `OperatorOut.main_holder` (other weapons) | most rounds | unchanged |
| `OperatorOut` | no marker for the holder | `holder_evidence` (`repeats` for Operator and Outlaw, `history` for the rest, null without a holder), `holder_test` (`operator_holder_agent`, `outlaw_holder_agent`, null otherwise) |
| `OperatorSummary` (`/matchup`, `/sheet`) | `main_holder` | same, plus `holder_evidence`, `holder_test` copied from `/operator` |
| `/api/reference` `tests` | habit, spot and first-ban tests | plus `operator_holder_agent` (4095/4763 against 3246/4763) and `outlaw_holder_agent` (1571/2198 against 1195/2198), counts in `hit` and `league`, unit rounds |

# API changes: agent pools ranked on the prepared map (EXPORT_VERSION 40)

| Where | Old | New |
| -- | -- | -- |
| `Player.agents` (`/players` with `map`) | most maps on the map first | ranked by the player's last 20 maps (any map, in the window) played on that map; when none of them was there, by the last 20; then most maps on the map, then name. `x` and `n` unchanged: maps on that map in the window |
| `PlayersOut` | no marker | `evidence` (`repeats` with `map`, `history` without), `test` (`agent_pool_last20_on_map` with `map`, null without) |
| `/api/reference` `tests` |  | plus `agent_pool_last20_on_map` (1751/5096 against 1289/5096, unit maps) |

# API changes: plain place names on spots (EXPORT_VERSION 41)

| Where | Old | New |
| -- | -- | -- |
| `Spot` (`/spots`) | `cell` only | `callout`: name of the nearest area of the map (`core/callouts.py`: the sites and the two spawns) within 3 cells of `cell`, null when none is near; a name for the cell, no claim and no `test` |

# API changes: habit shrinkage and strength words (EXPORT_VERSION 42)

| Where | Old | New |
| -- | -- | -- |
| `Habit` (`/habits`, `/sheet`) | `rate`, `league`, `evidence`, `test` | plus `shrunk` (the team's share pulled towards the league's on the same map by 100 to 300 pseudo-units, `SHRINK` in `core/rules.py`; null for comp or with a hidden rate) and `strength` (`strong`, `moderate`, `weak`, `none`); `rate` and `league` stay the raw x/n |
| `HabitsOut.habits` | pace, trade, operator by side, then the rest | strongest repeat first: pace on attack (strong), then moderate (pace on defense, trade, post_plant, comp), weak (operator, spacing), none (pistol); ties keep the old order |
| `/api/reference` `tests[]` (`TestNote`) | no strength | `strength`: from the value and the measured cutoffs (correlation 0.50 / 0.30 / 0.10, share gain 0.20 / 0.10 / 0.03, Brier skill weak 0.01); none when the interval reaches 0 |
| enum |  | `Strength` |

# API changes: the player tier of the spots (EXPORT_VERSION 43)

| Where | Old | New |
| -- | -- | -- |
| `Spot` (`/spots`, `/sheet`) | `players` only | plus `owner`: the handle of the one named player behind every cast at a setup habit (4+ maps and 80%+ of them, most casts before 10 s); null otherwise. The handle is one of `players`, so the same player floor applies (`MIN_GAMES` kept maps) |
| `Spot.evidence`, `Spot.test` | habit = `repeats` + `spots_own` | an owned spot = `repeats` + `spots_player`, or `spots_player_placeable` for a placeable on defense |
| `/api/reference` `tests` |  | plus `spots_player` (332/442 later maps, +0.266 [+0.176, +0.291] over 52%) and `spots_player_placeable` (111/163 over 51.9%, +0.162 [+0.085, +0.241]); no league count, `baseline` is the share |

# API changes: the holder rule as tested, holder and agent pool tests from `val-scout evaluate` (EXPORT_VERSION 44)

| Where | Old | New |
| -- | -- | -- |
| `OperatorOut.main_holder` (`/operator`, Operator and Outlaw) | the player whose agent with most maps in the window holds the weapon most league-wide; league rates over every kept game | the player whose agent in his latest map of the slice holds it most; league rates from kept games strictly before the slice's last map |
| `OperatorOut.holder_evidence` | `repeats` for Operator and Outlaw | `history`: held out as served the rule only ties the team's earlier holder (+0.016 [-0.007, +0.038]); `holder_test` still names the test |
| `/api/reference` `tests` (`operator_holder_agent`, `outlaw_holder_agent`, `agent_pool_last20_on_map`) | constants copied from the research archive | read from the evaluation cache, counted by `val-scout evaluate` (`Evaluation.operator_holder`, `outlaw_holder`, `agent_pool`); `evidence` and `strength` follow the interval |

# API changes: aligned with the League app (EXPORT_VERSION 45)

| Where | Old | New |
| -- | -- | -- |
| `ScopeOut`, `Scoped` | in `schemas/common.py` | `schemas/scope.py`, the same text as the League app apart from the count field (`maps`) and the cuts (`map`) |
| `scope.opponent` on `/matchup` and `/sheet` | null | the opponent asked; `maps` stays the team's maps in the window |
| `Filters` | no scope | `scope` (window, maps in it or on `map`, `map`) |
| `Filters.opponents`, `Filters.opponent_maps` | slugs, and `[{team, maps, by_map}]` | one list `opponents`: `[{team, maps, by_map}]`; `opponent_maps` removed |
| `TeamEntry.games`, `FilterEntry.games`, `WindowEntry.games`, `PatchEntry.games` | `games` | `maps` (the field is named by the unit) |
| `TeamEntry.league` (a league name) | `league` | `competition`; `league_<field>` stays for baselines |
| `ErrorOut` `invalid_opponent` params | `reason` only for a Last N window | `reason` always: `same_team`, `no_games_in_window` (`last_window` is gone since 2026-12-16) (enum `OpponentReason`) |

# API changes: one owner per fact (EXPORT_VERSION 46)

| Where | Old | New |
| -- | -- | -- |
| `/sheet` `maps` | the team's maps minus those it bans in most vetoed series | the team's maps in `VetoOut.pool` (the maps of its latest vetoed series), most played first; every map it played without a stored veto |
| `/sheet` `maps[].defaults`, `/matchup` `counters`, `/counters` rule `spot` | three selections in three services | unchanged results, one module `services/spots/picks.py` |
| `/maps/utility` `abilities` | composed per request from the layer and the `/spots` answer | stored in the layer at export, after the spots are settled; same fields |
| `HabitKey.operator`, `/habits` and `/api/reference` key `habit.operator[.side]` | `operator`: Operators held in half and full buys | `operator_gun_buys`, `habit.operator_gun_buys[.side]`: the same count under a name that says its rounds; `/operator` `hold` counts every buy |
| `SuggestionsOut.window` (`/counters`) | the window | removed: `scope.window` carries it |

# API changes: the Operator holder is the player with most rounds again (EXPORT_VERSION 47)

Held out by event with the latest agent known, the agent rule tied the most-rounds rule (+0.016 [-0.007, +0.038]); the 86% in the research used the agent of the map being forecast.

| Where | Old | New |
| -- | -- | -- |
| `OperatorOut.main_holder` (`weapon=operator` and `outlaw`) | the player whose latest agent holds the weapon most league-wide | the player who held it in most rounds (ties by handle), as for every other weapon |
| `OperatorOut.holder_evidence`, `OperatorOut.holder_test`, `OperatorSummary.holder_evidence`, `OperatorSummary.holder_test` | served | removed |
| `/api/reference` `tests` | `operator_holder_agent`, `outlaw_holder_agent` | removed; `agent_pool_last20_on_map` stays |

# API changes: the player spot tests are counted, not copied (EXPORT_VERSION 48)

| Where | Old | New |
| -- | -- | -- |
| `/api/reference` `tests` `spots_player`, `spots_player_placeable` | constants from the research archive (332/442 over 52%, 111/163 over 51.9%) | counted by `val-scout evaluate` on the served rule, held out by event: 518/670 over 46.5% (+0.308 [+0.264, +0.360]) and 93/139 over 47.2% (+0.197 [+0.103, +0.293]), unit maps, with the league's count; both hold, so `Spot.evidence` stays `repeats` |

# API changes: the light buy after a lost pistol (EXPORT_VERSION 49)

| Where | Old | New |
| -- | -- | -- |
| `/habits` `habits[]` | six habits (and comp with a map) | `light_buy` too: x/n rounds after a lost pistol with a loadout of 4,000 credits or more, the league beside it, `shrunk`, `strength` weak, `evidence` repeats, `test` `habit.light_buy` |
| `/api/reference` `tests` | no key for it | `habit.light_buy`, counted by `val-scout evaluate` held out by event (Brier skill, intervals over whole series) |

# API changes: utility follow-up per player and ability (EXPORT_VERSION 50)

| Where | Old | New |
| -- | -- | -- |
| `/players` `players[].follow_ups` | none | `[FollowUp]`: `ability`, `rate` (x casts followed up by a teammate's kill within 5 s and 20 m of the caster, n casts), `league`, `shrunk`, `evidence` history, `test` `utility_follow_up`; abilities cast 50+ times; the same names as the other rates |
| `/api/reference` `tests` | no key for it | `utility_follow_up`: held out by event, Brier skill +0.000 [-0.001, +0.001], so `evidence` history and `strength` none |

# API changes: the league curve on the Operator timing (EXPORT_VERSION 51)

| Where | Old | New |
| -- | -- | -- |
| `/operator/timing` `league` | none | `[TimingWindow]`, the same four windows over every other team in the window and map: stance and `rate` (x/n defense rounds with a holder forward); `evidence` stays history, no `test` |

The evaluation recounts the all-map league curve (`val-scout evaluate`, `docs/evaluation.md`).

EXPORT_VERSION 52: a `follow_ups` entry whose count the remainder rule hid keeps no `shrunk`, as for habits (the real export's leak scan found it).

# API changes: the site read (EXPORT_VERSION 53)

| Where | Old | New |
| -- | -- | -- |
| `GET /api/teams/{team}/site-read?map=` | none | `SiteReadOut`: `cells[]` and `league[]` of `{by_s, area, rounds: Rate, hits: [{site, rate: Rate}]}`, `evidence` history, `test` `site_read`; map required (422 `map_required`), window as the other team routes, no `opponent` |
| `/api/reference` `tests` | no key for it | `site_read`: Brier skill of the team's cell split against the league's cell split |

The build database gains `attacker_positions` (alive attackers' positions once at each window end, 20/40/60/100 s; the app database holds only the counts).

# API changes: one name for the game count (EXPORT_VERSION 54)

The count of games behind a row is `played` in both apps (the LoL app's `games` becomes `played` there too). The league baseline is already `league` in every VAL row; the League app renames its own.

| Where | Old | New |
| -- | -- | -- |
| `scope.maps` (every team answer, `/filters`) | `maps` | `played` |
| `/api/health` | `maps` | `played` |
| `/api/teams` `TeamEntry` | `maps` (`wins` unchanged: maps won, of `played`) | `played` |
| `/filters` `windows[]`, `seasons[]`, `events[]`, `unavailable[]`, `meta` | `maps` | `played` |
| `/filters` `values[]`, `patches[]`, `opponents[]`, `opponents[].by_map[]`, `teams_with_maps[]` | `maps` | `played` |

Rates named `maps` (`/players`, `/spots` `maps`, `/overview` `maps` and `maps_played`) are unchanged: they are Rates or lists of maps, not the game count.

# API changes: evidence on the row only

| Where | Old | New |
| -- | -- | -- |
| `/veto/plan` `team_evidence`, `team_test`, `opponent_evidence`, `opponent_test` | a block marker beside the per-step one | removed; read `evidence` and `test` on each `order[]` step (a team without a stored veto has no step) |

# API changes: `opponent` where the export stores an answer per opponent

`opponent` is declared only on the routes that serve it: `/operator`, `/maps/operator`, `/maps/utility`, `/spots` (optional, the stored slice of the maps against it) and the pair routes `/counters` (optional), `/sheet` (optional), `/matchup` and `/veto/plan` (required). `/players`, `/habits`, `/overview`, `/veto` and `/maps/site-read` do not take it. The privacy floor holds: only opponents listed in `/filters` `opponents` have a slice.

# API changes: endpoint names

Same data, new paths; every drawn map layer is under `/maps/`. `operation_id` follows the function name.

| Where | Old | New |
| -- | -- | -- |
| Operator by time of the round | `GET /api/teams/{team}/operator/timing` (`operator_timing`) | `GET /api/teams/{team}/maps/operator` (`maps_operator`) |
| Where the attackers stand by time | `GET /api/teams/{team}/site-read` (`site_read`) | `GET /api/teams/{team}/maps/site-read` (`maps_site_read`) |

# API changes: the utility casts per ability are on `/spots` (EXPORT_VERSION 55)

| Where | Old | New |
| -- | -- | -- |
| `/maps/utility` `abilities[]` (`ability`, `casts_total`, `casts_drawn`) | per ability, beside the layer | removed; the layer is `grid`, `frame`, `columns`, `rows`, `names`, `u`, `v` and `scope` only |
| `/spots` `abilities[]` | `uses`, `rounds`, ... | plus `drawn`: the casts of the ability (all its agents) in the cells of `/maps/utility` under the same key; `casts_total` is `uses.x` (hidden when `uses.hidden`) |

# API changes: `/counters` owns the spot counters, `/sheet` carries the rows of the other endpoints

| Where | Old | New |
| -- | -- | -- |
| `/counters` | `suggestions` only; no `opponent` | `opponent` optional; plus `counters`: the spot counter rows of `/matchup` (the same `Counter`), `near` filled with `opponent`, empty without |
| `/sheet` `maps[].pistol`, `post_plant` | `{rate, evidence, test}` | the `/habits` row itself (`Habit`: `key`, `side`, `rate`, `league`, `shrunk`, `strength`, `seen`, `evidence`, `test`) |
| `/sheet` `maps[].comp` | `{agents, evidence, test}` (empty agents without a comp) | the `/habits` `comp` row (`Habit`, top comp in `comp`), null without a comp |
| `/sheet` `maps[].veto`, `defaults`, `counters` | `VetoMap`, `Spot`, `Counter` | unchanged: already the rows of `/veto`, `/spots`, `/matchup` |

`/sheet` `maps[].operator` (`OperatorSummary`, as in `/matchup`) stays a summary of `/operator`.

# API changes: one suggestion row (EXPORT_VERSION 56)

`Suggestion` (`schemas/common.py`) is the row of a ranked list: `subject`, `action`, `rate`, `league`, `map`, `side`, `why`, plus `evidence` and `test`. The League app uses the same text.

| Where | Old | New |
| -- | -- | -- |
| `/counters` `suggestions[]` | `rule`, `side`, `map`, `subject`, `sample`, `threshold`, `evidence`, `test` | `why` (was `rule`, same values), `action` (new: `hold` for the Operator rules, `cast` for a spot, `ban` for a first ban), `rate` (was `sample`), `league` (new: the spot's league Rate; null for the other rules), `side`, `map`, `subject`, `evidence`, `test`; `threshold` removed (the share each rule must reach is in the route text) |
| `/veto` `usual[]` | `action` (`ban`/`pick`), `map`, `rate`, `evidence`, `test` | the same row: `subject` is the map (was `map`; `map` is now null), `action` (`ban`/`pick`), `rate`, `league` null, `side` null, `why` null |
| `SuggestionAction` | none | `ban`, `pick`, `hold`, `cast` |

Not moved to the row: `/veto` `after[]` (`gone` and `then` are two subjects), `/veto/plan` `order[]` (ordered steps with `who`, a decider with a nullable rate), `/matchup` `counters[]` (a grid cell and a `near` list), `/spots` `spots[]` (a map-grid row: `cell`, `callout`, `owner`, `median_t`). Their baseline field is already `league` where they have one.

# API changes: row-subset query filters

`side` (`attacker`/`defender`), `agent`, `ability` and `player` keep stored rows of an answer; nothing is counted anew, so no new slice is published. Each route declares only the cuts it has rows for; a value that matches no row gives the answer with empty lists.

| Route | Params | Keeps |
| -- | -- | -- |
| `/spots` | `side`, `agent`, `ability`, `player` | `spots[]` by all four (`player` matches `players` or `owner`); `abilities[]` by `agent`, `ability`, `player`; the table has no side, so `side` empties it |
| `/maps/utility` | `side`, `agent`, `ability` | cell `rows` with `u` and `v`; `agent` through the abilities of `/spots` under the same key |
| `/maps/operator` | `side` | the layer rows on that side; the stances (`windows`, `league`, defense rows) only for `defender` |
| `/maps/site-read` | `side` | `attacker` or unset keeps the read; `defender` empties `cells` and `league` |
| `/operator` | `agent` | `by_agent[]` |

Composition and patch stay as they were: patch is a `window` key, composition is the top comp row of `/habits`.

# API changes: what to clear a spot with (EXPORT_VERSION 57)

| Where | Old | New |
| -- | -- | -- |
| `Counter.near` (`/matchup`, `/sheet`, `/counters` `counters[]`) | abilities `opponent` cast near the spot, most casts first | `clear_with`: the same `[{ability, count: Rate}]`, ranked by `count` as a rate (x/n: the share of the opponent's casts of the ability on the map that fall within 8 m of the spot), then x, then name. The opponent is usually our own team: these are the abilities we would clear that defense spot with |

# API changes: habits furthest from the league first (EXPORT_VERSION 58)

| Where | Old | New |
| -- | -- | -- |
| `/habits` `habits[]` order | strongest repeat first (`strength`) | furthest from the league first: the gap between the share `rate.x/rate.n` and `league.x/league.n` (a hidden or empty count counts as no gap); ties in the order pace, trade, operator_gun_buys, post_plant, spacing, pistol. The team's own scouting (Cloud9 as `team`) reads its biggest departures from the league at the top. `strength` is unchanged and still tells how well the habit repeated |

# API changes: shared test rows

| Where | Old | New |
| -- | -- | -- |
| `/api/reference` `evaluation[]` (`EvalRow`) | `kind`, `hit`, `league`, `gain`, `gain_low`, `gain_high`, `key`, `evidence` | the same fields; the seven shared ones are the base `EvalBase` (`kind`, `hit`, `league`, `gain`, `gain_low`, `gain_high`, `evidence`), with the same names in both apps, and `key` is the row's own. `league` may be null in the contract (a test with no plain comparison); every VALORANT row has one |
| `/api/reference` `tests[]` (`TestNote`) | typed: `key`, `evidence`, `statistic`, `value`, `low`, `high`, `baseline`, `hit`, `league`, `teams`, `maps`, `strength` | unchanged: this is the typed shape the League app moves to (it had `values{}` and `rates{}` bags) |

# API changes: the Operator page per player and per agent (EXPORT_VERSION 59)

`agent` and `player` on `/operator` are row-subsets of the whole page, not a filter of one list.

| Where | Old | New |
| -- | -- | -- |
| `OperatorOut.by_agent[]` (`AgentHold`) | `agent`, `held` | plus `hold` (by side), `by_buy`, `won_with`, `won_without`, `opening_duels`: the page's figures counted for the agent's holders, x/n rounds (`HolderBlock`) |
| `OperatorOut.by_player[]` (`PlayerHold`) | none | the same block by named player (a player of `/players`, held on 2+ maps), most rounds first, ties by handle |
| Marshal and Odin | `by_agent` (held only) | `by_agent` and `by_player` empty: too few rounds per holder; the team summary stays |
| `OperatorOut.changes_hands`, `pickups`, `pickups_precise` | `Rate` | `Rate` or null: null under an `agent` or `player` cut |
| `/operator?agent=` | kept the agent's row of `by_agent`, the rest of the page unchanged | `agent` or `player` (not both): `hold`, `by_buy`, `won_with`, `won_without` and `opening_duels` are the holder's, `main_holder` the player (null for an agent), `by_agent` or `by_player` his row alone; `by_map` and `weapons` empty, `changes_hands`, `pickups`, `pickups_precise` null; `league_opening_duels` stays the league's |
| `/operator` errors | none for the cut | Marshal or Odin with `agent` or `player`: 422 `invalid_request` (`reason` `not_stored`); both together: 422 (`reason` `with_agent`); a holder not listed: 404 `no_games_in_window` |
| `by_agent[]`, `by_player[]` listing | agents and players on 2+ maps | also 8+ rounds held (`HOLDER_LEAST`): on the 2026 data 4 in 10 holders had fewer (Operator 123 of 360 players, 173 of 478 agents; Outlaw and Judge more) |
| a holder row with `held` hidden by the remainder rule | n/a | every other count of the row is hidden too (`won_with` n is the rounds held) |
| `/maps/operator` | `side`, `map`, `opponent` | unchanged: no `agent` or `player` (the layer is too thin per holder) |

# API changes: `side` on `/habits`, side rows on `/overview` (EXPORT_VERSION 60)

| Where | Old | New |
| -- | -- | -- |
| `/habits?side=` | not declared | `attacker` or `defender`: row-subset, keeps the habits whose `side` is that side; the habits of both sides (`pistol`, `light_buy`, `comp`, `side` null) are dropped, so every number left is counted on that side |
| `OverviewOut.sides[]` (`SideRecord`) | none | `side` (`attacker`, `defender`), `rounds`: x rounds won of n played on the side (x/n rounds); the n of the two add up to `rounds`, the leak relations `sides` and `sides_won` check the remainder |
| `/overview`, `/players` | no `side` | still none: the overview's record, maps and economy are not counted per side, and a player's maps have no side; the side rows are read as they are |

# API changes: `gone` on `/veto/plan`

| Where | Old | New |
| -- | -- | -- |
| `/veto/plan?gone=` | not declared | repeated map names already out of the pool (`gone=bind&gone=haven`): no step names one; the what-if of `VetoFollow.gone`. Composed from the same stored answers, nothing stored changes (the export version stays). An unknown map: 404 `map_not_found` |
| `VetoPlanOut.gone` | none | the maps asked, in order, without repeats; `[]` when none |

# API changes: `/filters` in the League app's shape

Request-time only: the stored filters answers are unchanged (the export version stays).

| Where | Old | New |
| -- | -- | -- |
| `Filters.values` (`[{kind, value, played}]`) | one list of agents and players | removed; `agents` and `players` (`[{value, played}]`, most maps first) |
| `Filters.sides` | none | `[{value: attacker, played}, {value: defender, played}]`: the sides `/habits` and `/maps/operator` answer for; `played` is the team's maps in the window (on the map, when given); empty without maps |
| `Filters.slices` | none | `[{value: <map>, played}]`: the maps the team played 2+ times in the window, most maps first (only the one asked with `map`); the League app lists `game_numbers` under the same key |
| `Filters.weapons` | none | `[{value, held, holders}]`: every weapon with a stored answer in the window (and on the map), in `Weapon` order; `held` x/n rounds, `holders` true for the Operator, Outlaw and Judge (the `agent` and `player` cuts of `/operator`) |
| `Filters.windows`, `opponents`, `meta`, `unavailable`, `teams_with_maps` |  | unchanged; `opponents` here are the stored slices, `teams_with_maps` the head to head list |
| `/filters` `window` | picked the window of `opponents` | picks the window of `opponents`, `sides`, `slices` and `weapons` |

# API changes: filters not added

| Filter | Why not |
| -- | -- |
| `map` on `/overview`, `/veto`, `/counters`, `/veto/plan` | A cut must change every number on the page. `/overview` has map rows but its record, economy and rounds are not per map; `/veto` has per-map rows but `after` and `usual` name two maps or none and `pool` is the latest series; `/counters` rows are mostly map-less (first ban, eco, Operator hold); `/veto/plan` is an ordered sequence a map cut would break. Use `/habits`, `/players`, `/operator`, `/spots` and the layers, which are stored per map |
| `side` on `/players`, `/overview` | a player's maps have no side; the overview has `sides` rows instead |
| `opponent` on `/habits`, `/players` | The slice needs 10+ teams past the unit rule (2+ meetings on a map in one event). Counted on the real build database (146 teams): the default window is the meta patch range, where at most 5 teams have any opponent unit (10 team-opponent pairs); 33 teams in 2026 and 67 in `all`, which are not the default |
| `agent`, `player` on `/maps/operator` | the layer is too thin per holder (cells of 8+ positions) |
| `side` on `/operator` | the page counts per side only in `hold` and in the holder blocks' `hold`; `by_buy`, `won_with`, `won_without`, `opening_duels` and `by_map` are not stored per side, and a cut must change every number on the page. Read `hold` for the sides |
| `agent`, `player` for the Marshal and Odin | held in too few rounds per holder: the team summary only (422 `not_stored`) |

# API changes: review fixes (EXPORT_VERSION 61)

| Where | Old | New |
| -- | -- | -- |
| `ScopeOut` | `window`, `played`, `map`, `opponent` | plus `side`, `agent`, `ability`, `player`: the cut the answer was read with, null when none |
| `/operator?agent=` or `?player=`: `scope.played` | the team's maps | the maps the holder held the weapon on (`HolderBlock.maps.x`) |
| `HolderBlock` (`by_agent[]`, `by_player[]`) | no maps | `maps`: x maps on which the holder held the weapon, n the team's maps |
| `/operator?agent=` or `?player=` of a holder whose `held` the remainder rule hid | 200 with hidden counts | 404 `no_games_in_window` |
| `/spots?side=` | `abilities[]` unchanged | `abilities[]` empty: the table has no side |
| `PlayersOut`, `Player` | `evidence`, `test` on the answer | on each `Player` (about its `agents`); `follow_ups` rows keep their own |
| `/counters` `first_ban` | `repeats`, `test` `first_ban_in_event` in any window | the same in an event window only, else `history` and no `test` |
| `/veto/plan` with `gone` | the evidence of the plan without it | a step whose map `gone` changed is `history`, no `test` |
| `/maps/site-read` `cells[]`, `league[]` | cells of any size | cells of 8+ rounds only; settled across windows; in a Last N window, `league` is the league of the season; `evidence` read from the evaluation |
| `Habit.strength` | a table in `core/rules.py` | the cutoffs applied to the evaluation notes of the export; the habits' shrunk rates are tested with the k they are served with |
| `/counters` `operator_hold` | 20% | 40% (counted shares, not tested: at 20% it fired for 14 of 16 teams that hold one) |
| `OpponentReason` | `last_window` | removed: a Last N window takes an opponent when both teams have it (`no_games_in_window` when they never met inside it) |
| `WindowEntry` (`/filters` `windows[]`) | `key`, `label`, `maps` | plus `first`, `last` (ISO dates of the window's maps; null for a range with none) and `thin` (under 8 maps) |
| `GET /teams/{team}/history` | none | new: `record`, `series_record`, `matches[]` (`key`, `date`, `event`, `opponent`, `score`, `won`, `replay`, `veto[]`, `maps[]`); query `window`, `opponent`, `map`, `agent`; `history` marker |
| `GET /teams/{team}/replay` | none | new: without `series` the index of replayable series; with `series` the five veto steps with `shown`, `played`, `verdict`, `hit` and a running `Rate` of steps |
| `HabitKey` | `utility_5`, `utility_10`, `first_cast` | `utility_5` only |

# API changes: review, aim and early site read (EXPORT_VERSION 74)

| Where | Old | New |
| -- | -- | -- |
| `GET /teams/{team}/review` | none | new: without `series` the index `matches[]` (`key`, `date`, `opponent`, `held`, `league`); with `series` the series with `lines[]` (`map`, `side`, `ability`, `cell`, `callout`, `history`, `held`, `league`); `evidence`, `test` `review_lines` |
| `Spot.concentration` | none | `top` (a `Rate` of rounds of the largest series), `warn`, `evidence`, `test`; null under 6 rounds from 3 series |
| `Spot.check`, `Counter.check` | none | `older`, `newer` (`Rate` of rounds), `holds`, `evidence`, `test`; null without an older and a newest event with enough rounds |
| `Spot.aim` | none | `toward`, `steady`, `within`, `league` (`Rate` of casts), `evidence`, `test` `aim_direction`; null unless 4+ casts from 3+ series share one aim |
| `/maps/site-read` `cells[]` | `by_s` 20, 40, 60 and 100 | plus `by_s` 5, 10 and 15 from the area of early casts; every cell has `evidence` and `test` (null on the late cells) |
| `/operator/timing` windows | `evidence` always `history` | the verdict of `operator_timing_windows`, with `test` when it passes |
| Build database `abilities`, `casts` | no view | `vx`, `vy`, `vz`: unit view vector of the cast, null when the supplement has none |

# API changes: markers from their tests (EXPORT_VERSION 75)

| Where | Old | New |
| -- | -- | -- |
| `/maps/site-read` `cells[]` at 5, 10, 15 s | `evidence` from the team split against the team's plain split | the team split against the league's split in the cell (`history`, -0.003 [-0.006, -0.001]); shape unchanged |
| `/players` `players[].evidence` on a map | always `repeats` | the verdict of `agent_pool_last20_on_map`; shape unchanged |

# API changes: the same shapes as the LoL app (EXPORT_VERSION 76)

| Where | Old | New |
| -- | -- | -- |
| `/flags`, `/counters` | `suggestions: [Suggestion]` | `flags: [Flag]` (`subject` always a string, `why` `FlagRule`, `rate`, `league`, `threshold`, `map`, `side`, `evidence`, `test`); no `action`; `operator_hold` has the subject `Operator` |
| `/players` `players[]` | `maps: Rate` | `played: Rate` |
| `Trait` | `rate`, `of` | `played`, `ranked` |
| `/replay` `steps[]` | `action`, `shown: str or null` | `kind` (`VetoAction`), `shown: list[str]` (empty when the plan named no map) |
| `/api/teams` `TeamEntry` | `wins` | removed; `series` carries the record |
| `/filters` | `seasons`, `events`, `patches` optional; `WindowEntry` `first`, `last`, `thin` optional; `PatchEntry` `seasons`, `events` optional; `scope` not required | all required, as in the LoL app |
| team against itself | 422 `invalid_opponent`, `reason` `same_team` | 422 `same_team`, params `team`; `OpponentReason` keeps `no_games_in_window` |
| `window` query | at most 60 characters | at most 100, as in the LoL app |
| `TestNote.key`, `FeatureNote.key`, `EvalRow.key` | `str` | `CheckKey` (every test a `test` field can name) |
| `Strength` schema | the habit strength enum | `HabitStrength` (the LoL app's `SeasonStrength` is a matchup object: a different fact) |
| MCP `get_reference`, `get_flags` | own wording | the same first sentence as the LoL app |

`Rate.hidden` stays (always false): the LoL app dropped the concept, the VALORANT frontend may still read it.
