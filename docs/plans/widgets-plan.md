# Widgets we do not have yet (VALORANT)

Source: the competitor review in `../val-competitors.md` (Hackathon root), 43 Category 1 projects read on 2026-12-13. This file lists the widgets that A and B tier projects have and we do not, how those projects built them (links to their code, pinned to the commit read on 2026-12-14), and how to build each one inside our rules:

- aggregate-only export and the privacy floor (decisions.md section 2);
- `x/n` on every number;
- no numpy, pandas or polars (AGENTS.md);
- "when X, they do Y" findings ahead of raw display.

Each widget opens with **the finding**: the sentence a coach should read. The numbers in it are examples of the wording, not results. Every linked repository is MIT licensed. Read their code for the method; write ours from scratch in our own structure.

## What we already have, so it is not on the list

- League-standard label on spots (`SpotHabit.standard`).
- Operator hand-off between rounds (`OperatorOut.changes_hands`) and the other sniper weapons (Outlaw, Marshal, Odin; decisions.md section 12).
- Buy split on Overview (`by_buy` win rate) and Operator (`OperatorOut.by_buy`).
- Self-scout through "my team", filters in the URL, and a printable report.

## Blocked by the data rule

Do not build these. They publish per-game or per-round data:

- lists of the rounds behind a habit, for VOD review (Round Barcode, Qubro, SkyScout);
- a round replay or a timeline scrubber (StratSight, ValoSight, Strata9);
- single kill or cast positions plotted one by one (Setpiece's raw kill lines, Cirrus's replay).

## Summary

Effort: S is under a day, M is 1–2 days, L is 3–4 days, XL is a week or more.

| # | Widget (title on screen) | Page | Data in the build database today | Effort | Best reference |
| -- | -- | -- | -- | -- | -- |
| W1 | Where do they plant, by buy? | Overview | Yes | M | Tells, Ghost Tape |
| W2 | What gives their site away? | Habits | Yes | L | Smokescreen |
| W3 | Does hitting this setup early pay? | Counters | Yes, but the aim for "thrown at the spot" needs W6 | L | Cirrus |
| W4 | Buy filter on habits, utility map and spots | 3 pages | Yes | L | C9 Scout, Tells |
| W5 | Where does their Operator kill from, and where does it die? | Operator | Yes | M | Setpiece |
| W6 | Which way do they aim it? | Spots | No: the ingest drops the aim vector | M | Setpiece, Cirrus |
| W7 | Where are they at 10 s, 20 s, 30 s? | Habits | No: only Operator holders' positions are kept | XL | Ghost Tape |
| W8 | Do their anchors rotate off a fake? | Habits | No: needs W7 | XL | Bait |
| W9 | Who wins and loses the opening duel? | Players | Yes | S | Setpiece |

## Our files every widget touches

| Step | Our file |
| -- | -- |
| Read the GRID feed and supplements | `backend/src/val_scout/ingest/game.py` (`FeedReader`, `FeedReader.supplement`) |
| Build-database tables | `backend/src/val_scout/dao/build_schema.py` |
| Buy kind per team-round (pistol, eco, half, full) | `backend/src/val_scout/ingest/build.py`, around line 105 |
| Site centres from plants | `backend/src/val_scout/services/maps.py` `sites()`, `counted_landmarks()` |
| Cell of a position (500 cm, grid 20) | `backend/src/val_scout/services/maps.py` `cell()`, `core/floor.py` (`MIN_CELL = 8`, `GRID = 20`) |
| Wilson interval | `backend/src/val_scout/core/evidence.py` `wilson()` |
| "Near" radius (8 m) | `backend/src/val_scout/export/near.py` `NEAR` |
| Register a stored answer | `backend/src/val_scout/export/build.py` (per map: `SLICE_FEATURES` in `export/answers.py`) |
| Leak scan | `backend/src/val_scout/export/check.py` |
| Held-out tests | `backend/src/val_scout/export/evaluation.py` |
| Routes | `backend/src/val_scout/api/routes/team.py` |
| Counter rules | `backend/src/val_scout/core/counters.py`, `services/counters.py` |
| Pages | `frontend/src/routes/*.tsx`, sections in `frontend/src/components/scout/` |

______________________________________________________________________

## W1. Where do they plant, by buy?

**The finding.** "On full buys they plant B: 31/52 rounds (league 40%). They win 19/31 after planting there." On defense: "They retake A in 6/21 rounds."

**How others built it.**

- Tells, [`site_hits.py` L52–159](https://github.com/Manavpatel06/tells/blob/9229cdd169324c8505802d3057c82b67ee62f295/pipeline/tells/site_hits.py#L52-L159): cluster all plants on the map (1,500 cm link, clusters of 10+ become sites), then per round type count the rounds with a plant at each site over the team's attack rounds of that type. Each rate has a Wilson 90% interval and `thin_sample` under 8. Round type is in [`round_type.py`](https://github.com/Manavpatel06/tells/blob/9229cdd169324c8505802d3057c82b67ee62f295/pipeline/tells/round_type.py): rounds 1 and 13 are pistol, otherwise thresholds on average loadout.
- Ghost Tape, [`core.ts` `siteHits` L176–189](https://github.com/arshdwani/ghost-tape/blob/995d6d8f72478f358f5665736b7e27705453d1c4/ingest/core.ts#L176-L189): per site the plant count, rounds won after the plant, and the median and quartile plant time. [`aggregate.ts` L65–76](https://github.com/arshdwani/ghost-tape/blob/995d6d8f72478f358f5665736b7e27705453d1c4/ingest/aggregate.ts#L65-L76) builds one row per team-round (buy, won, site) and runs `siteHits` for all rounds and per buy. The league split per side and buy on the same map is the baseline (same file, L114). Sites come from k-means on plants with k = 3 on Haven and Lotus, the same rule as ours (L377–391).
- Setpiece, [`Analysis.kt` `Site` L61–68](https://github.com/sourishv/setpiece/blob/d6c449a23fb0643853ed8219f5f7a943174a07ae/src/main/kotlin/setpiece/Analysis.kt#L61-L68): on defense, the opponents' plants at each site (`faced`) and the rounds this team won after them (`retaken`).
- C9 Scout, [`common.py` `strength` L18–26](https://github.com/Broder893/c9-scout/blob/f2927a9331e1539efaefc8c359fd4ab5d54eb8bc/app/common.py#L18-L26): the verdict word. "Strong" means n ≥ 30 and the league rate is outside the team's Wilson interval; "medium" means n ≥ 10.

**What we take.**

- Ghost Tape's shape: one row per team-round, plus the league on the same map, side and buy.
- Setpiece's retake count for defense.
- C9 Scout's verdict rule, on our `wilson()`.

**What we change.** We already have site centres (`sites()`), so no new clustering. Plant times stay medians only, with no quartiles, because quartiles of a small set come close to single rounds. No per-plant positions leave the export.

**Backend.**

1. `services/sites.py`: `build(conn, team, window, map_name)`. Join `plants` to `team_round` on (game, round, team). Give each plant the nearest centre from `counted_landmarks()`. Count, per side and buy (`BuyKind`):
   - attack rounds;
   - rounds planted at each site, and rounds won after planting there;
   - on defense, the opponent's plants at each site and the rounds this team won after them.
1. League: the same counts over every other team in the window and map, as in `services/habits.py`.
1. `schemas/sites.py`: `SitesOut(Scoped)` holding `attack: list[SiteRow]` and `defense: list[SiteRow]`. A `SiteRow` has `site`, `buy`, `planted: Rate`, `won_after: Rate` and `league: Rate`. Name sites A, B and C by the callout nearest each centre (`core/callouts.py`).
1. `Feature.sites`, stored per map; register it in `export/build.py` beside `Feature.spots`.
1. Counter rule `site_stack` in `core/counters.py`: one site at 60%+ of a buy's plants, n ≥ 8, 10 points over the league. This closes the gap that decisions.md section 16 names.

**Frontend.** A section "Where do they plant, by buy?" on Overview, with its own map and buy chips. Lead with the strongest row as a sentence and the verdict word; the table follows. On a phone, one row per site.

**Tests.** A unit test for the plant-to-site assignment on a fixture map with three centres. A test that a buy with under 8 rounds is hidden, not zero. The e2e leak checks run on the new route.

**Done when** the Overview answers the finding above for every kept team, and the `site_stack` counter shows on Counters.

______________________________________________________________________

## W2. What gives their site away?

**The finding.** "When their Sova darts from A Main before 15 s, they plant A: 14/17 rounds. A in all attack rounds: 45%."

**How others built it.** Smokescreen, [`scout/tells.py`](https://github.com/brandosabatini/smokescreen/blob/a5be2e6c1c827bc0f6046e3f597e172b70ef1944/scout/tells.py#L1-L38) and its [method, section 3](https://github.com/brandosabatini/smokescreen/blob/a5be2e6c1c827bc0f6046e3f597e172b70ef1944/METHODOLOGY.md#L73-L100):

- Only attack rounds that end in a plant, so the site is known.
- A feature is "(ability) from (callout)" before a cut-off (buy phase, 5, 10, 15, 20, 30 s). Casts within 8 s of the plant are dropped (`PLANT_GUARD`), since by then the site is no secret.
- A tell is listed only when it is seen in 4+ rounds and the lower Wilson bound of its site share is above the team's base rate.
- A logistic model blends a league model (every other team) with the team's own. It is scored leave-one-map-out against always guessing the favourite site.

**What we take.** The single-tell rule, the plant guard and the cut-offs. Skip the logistic model: it needs numpy, and single tells carry the "when X, they do Y" sentence on their own.

**What we change.**

- A "where" is our counted cell, or its callout from `core/callouts.py`, not a raw position.
- Raise the minimum to n ≥ 8 rounds, our floor.
- A tell must also beat the league: the same ability from the same cell in other teams' rounds must point to that site less often.

**Backend.**

1. `services/tells.py`: per team, window, map and cut-off (10, 20, 30 s), find rounds with a plant. Then:

   - Collect the (ability, cell) pairs cast before the cut-off and more than 8 s before the plant.
   - For each pair seen in 8+ rounds, take the site split in those rounds against the team's base split.
   - Keep a pair when the lower Wilson bound of its top site beats the base share.

1. `Feature.tells`, per map. `TellOut`: `ability`, `cell`, `callout`, `cutoff`, `site`, `rate: Rate`, `base: Rate` and `league: Rate`.

1. Held-out test in `export/evaluation.py`, like the existing `_spots_of_map`:

   - find tells on each team's earlier maps (`later_games` split);
   - score them on its later maps;
   - compare with the base site mix.

   Report the hit rate with its interval on the Accuracy page. Mark a tell as tested only when this test beats the baseline for the league as a whole.

**Frontend.** Cards on Habits under "What gives their site away?", strongest lift first. Each card has the sentence, its cell on the minimap, the cut-off chip, and a counter line ("Watch A Main before 15 s; a dart there means A").

**Depends on** W1's site assignment.

**Done when** the Accuracy page has the tells test, and Habits shows tells only on maps where the test holds.

______________________________________________________________________

## W3. Does hitting this setup early pay?

**The finding.** "Against a Vyse wall at C Main, attackers who hit it before 25 s won 54% (212/393); those who left it won 47% (257/546). Some signal. Across the league, not proof of cause."

**How others built it.**

- Cirrus, [`analysis.py` `_counter_for_hotspot_uncached` L731–779](https://github.com/zuhairhalawa/cirrus-scout/blob/1a224867a4db2fd9c1c41a5514f5394594c70c52/scout/analysis.py#L731-L779) and its [method, sections 8 and 9](https://github.com/zuhairhalawa/cirrus-scout/blob/1a224867a4db2fd9c1c41a5514f5394594c70c52/docs/METHODOLOGY.md#L102-L121):
  - Take every league round where any defense set the same ability within 4.5 m during the setup.
  - The round is "contested" when, in the first 25 s, an attacker threw recon, damage, flash or stall utility whose aim passes within 5.5 m of the spot (up to 35 m away), or cast from within 7 m.
  - Compare attack win rates contested against left alone, using a two-proportion z-test ([L247–254](https://github.com/zuhairhalawa/cirrus-scout/blob/1a224867a4db2fd9c1c41a5514f5394594c70c52/scout/analysis.py#L247-L254)). A comparison needs 8+ rounds in each arm.
  - Advice is hit, leave, no edge or untested ([L782–797](https://github.com/zuhairhalawa/cirrus-scout/blob/1a224867a4db2fd9c1c41a5514f5394594c70c52/scout/analysis.py#L782-L797)).
- Sightline, [`stats.py` `two_proportion_diff` L208–221](https://github.com/duongnq2798/sightline/blob/d84c73f8cb5a91e7f533c09d50b55c80ff9ff9d6/sightline/analysis/stats.py#L208-L221): the same with-and-without difference, with Newcombe's hybrid score interval (built from two Wilson intervals, so it stays inside ±1), and the difference hidden under a minimum per arm.

**What we take.**

- Cirrus's design: league-wide, observational, two arms.
- Sightline's Newcombe interval instead of a z-test, since we already have `wilson()`.
- Cirrus's four advice words.

**What we change.** Until W6 lands we have no aim, so "contested" means only an attacker cast within `NEAR` (8 m) of the spot before 25 s. After W6, add Cirrus's aim-line test.

**Backend.**

1. `core/evidence.py`: `newcombe(x1, n1, x2, n2)`, built on `wilson()`, with a unit test against Newcombe's published example.
1. `export/contest.py`: for each map and window, for each defense (ability, cell) with 8+ league rounds, count the two arms (rounds won and played). This is computed at export time with no team key, like `export/near.py`.
1. Store it in the `reference` answer (league-wide): `contest: list[ContestRow]` with `map`, `ability`, `cell`, `contested: Rate`, `left: Rate`, `diff` with its interval, `advice`.
1. Join at request time in `services/counters.py`: each `spot` counter looks up its (ability, cell) row.

**Frontend.** One line under each spot counter on Counters and on the matching spot in Spots: "Hit it early: 54% won vs 47% left (some signal)." The method page says it is an association.

**Done when** every spot counter with enough league rounds shows the line, and the method page explains the two arms.

______________________________________________________________________

## W4. Buy filter on habits, utility map and spots

**The finding.** It changes every other finding: "On ecos, their Killjoy turret moves to B Long: 9/14 rounds."

**How others built it.**

- C9 Scout, [`common.py` L4 and L32–42](https://github.com/Broder893/c9-scout/blob/f2927a9331e1539efaefc8c359fd4ab5d54eb8bc/app/common.py#L32-L42): round types go into the SQL `where` clause at request time, over a live DuckDB of all rounds.
- Tells: every habit is split by round type at build time, with a separate pistol view.

**What we change.** We cannot query raw rounds at request time: the app database holds aggregates only. So, like Tells, store each answer per buy. Our kinds are `pistol`, `eco`, `half` and `full` (`ingest/build.py`).

**Backend.**

1. Add `buy` to the key of `habits`, `maps_utility` and `spots` in `export/build.py`. Unset means all buys, as today.
1. Each service's `build()` takes `buy: BuyKind | None` and filters `team_round.buy`.
1. Routes accept `buy`. A 404 `no_games_in_window` names `buy`, so the client can drop it (decisions.md section 1, filters).
1. Measure the app database size before and after on the full export. If it passes the Railway volume size, store only `pistol` and `full` (most coach questions are "on pistols" and "on full buys").

**Frontend.** A buy chip group on each of the three widgets, kept in the URL. Each widget's filter stays on that widget (`page-filters.tsx`).

**Risk.** Many cells drop under the floor of 8 on eco and pistol. The empty state says so ("Too few eco rounds on this map").

**Done when** the three pages answer per buy and the database size is recorded in decisions.md.

______________________________________________________________________

## W5. Where does their Operator kill from, and where does it die?

**The finding.** "Their Operator kills most from A Screens onto A Main: 14 kills, 9 in the first 20 s. It dies most at Mid Top: 11 deaths."

**How others built it.**

- Setpiece, [`Analysis.kt` L303–328](https://github.com/sourishv/setpiece/blob/d6c449a23fb0643853ed8219f5f7a943174a07ae/src/main/kotlin/setpiece/Analysis.kt#L303-L328): group Operator kills by the killer's position (a spot radius); keep spots with 2+ kills, top 6. For each, store the mean victim position, the victims' most common callout, opening kills, and kills before 20 s. `OpPlayer` ([L55–59](https://github.com/sourishv/setpiece/blob/d6c449a23fb0643853ed8219f5f7a943174a07ae/src/main/kotlin/setpiece/Analysis.kt#L55-L59)) also keeps `diedHolding` and where.
- Prefire, [`pipeline/aggregate.py` L323](https://github.com/pineapplesour/prefire/blob/824f43f603da42a4c17a17bf6e8c4f9dd92fd50e/pipeline/aggregate.py#L323): Operator kills taken from the killer's loadout and position.

**What we change.** Setpiece keeps 2+ kills per spot and raw lines. We keep cell-to-cell flows only, with n ≥ 8, and name both ends by callout.

**Backend.**

1. `services/operator_kills.py`: from `kills` where `weapon` is the Operator and the killer is on the team.
   - Killer cell and victim cell come from `cell()`. Count kills per (side, killer cell, victim cell), with opening kills and kills before 20 s.
   - Count deaths of the team's Operator holder per cell, from `kills` with the victim holding an Operator (`loadouts.sniper`).
1. Keep flows and death cells with n ≥ 8, and at most 5 of each. `Feature.operator_kills`, per map, also per weapon like `operator_timing` (`weapon_feature`).
1. Add the cell-pair rule to `export/check.py`: both ends must be cell centres, n ≥ 8.

**Frontend.** On the Operator page minimap: arrows from killer cell to victim cell, thickness by count, numbered, with a callout sentence per arrow. Below the map: "Dies most at ...". No raw lines.

**Done when** the Operator page shows flows for the main holder on each map with enough kills, and the leak scan covers pairs.

______________________________________________________________________

## W6. Which way do they aim it?

**The finding.** "neT's Toxic Screen from A Lobby, aimed toward A Root: 72/155 rounds."

**How others built it.**

- Setpiece, [`Extract.kt` L76–82](https://github.com/sourishv/setpiece/blob/d6c449a23fb0643853ed8219f5f7a943174a07ae/src/main/kotlin/setpiece/Extract.kt#L76-L82): read `view.x`, `view.y` from the supplement frame and normalise. [`Analysis.kt` L216–245](https://github.com/sourishv/setpiece/blob/d6c449a23fb0643853ed8219f5f7a943174a07ae/src/main/kotlin/setpiece/Analysis.kt#L216-L245): a cast joins a setup only within `PLACE_CM` (450 cm) and within `AIM_DEG` of the setup's running mean aim.
- Cirrus, [`analysis.py` `_aim` L435–451](https://github.com/zuhairhalawa/cirrus-scout/blob/1a224867a4db2fd9c1c41a5514f5394594c70c52/scout/analysis.py#L435-L451): the mean of the unit aim vectors. Its length (0 to 1) is how consistent the aim is; turn it into minimap space for the arrow.

**Our gap.** `FeedReader.supplement` in `ingest/game.py` (around L352–375) reads `frame["position"]` and drops `frame["view"]`.

**Backend.**

1. Ingest: add `vx` and `vy` (unit vector, nullable) to the cast dict in `FeedReader.supplement`, and two `Double` columns to `casts` in `dao/build_schema.py`. Rerun `ingest` (about 5 minutes).
1. Spots: per spot, the mean of the unit vectors and its length, as Cirrus does. Publish `aim: [du, dv]` in minimap space and `aim_fit` only when n ≥ 8 and the fit is at least 0.7; otherwise null. Add `toward`: the callout the aim line meets first within 35 m.
1. After this, W3 can add Cirrus's aim-line contest test.

**Frontend.** An arrow from each spot marker on the Spots map, opacity by `aim_fit`. The spot sentence adds "aimed toward A Root".

**Done when** spots carry aim on every map with supplements, and W3 uses aim.

______________________________________________________________________

## W7. Where are they at 10 s, 20 s, 30 s?

**The finding.** "At 0–10 s on defense they have a player at A Tree in 74/117 rounds still going then (league 29%)."

**How others built it.** Ghost Tape:

- [`tracker.ts` L24–27 and L120–133](https://github.com/arshdwani/ghost-tape/blob/995d6d8f72478f358f5665736b7e27705453d1c4/ingest/tracker.ts#L120-L133): one position sample per live player every 2 s (`TRACK_STEP`), from the snapshot every event carries.
- [`core.ts` L6–13](https://github.com/arshdwani/ghost-tape/blob/995d6d8f72478f358f5665736b7e27705453d1c4/ingest/core.ts#L6-L13): round-clock bins 0, 10, 20, 30, 40, 50, 60 and 75+ s, plus an "after the plant" bin.
- [`core.ts` `liveIn` L224–228](https://github.com/arshdwani/ghost-tape/blob/995d6d8f72478f358f5665736b7e27705453d1c4/ingest/core.ts#L224-L228): the denominator is the rounds still going in that bin and not yet planted. Without this, late bins look empty.
- [`core.ts` `crossFit` L191–222](https://github.com/arshdwani/ghost-tape/blob/995d6d8f72478f358f5665736b7e27705453d1c4/ingest/core.ts#L191-L222): split matches into two halves, find hotspots in one half and measure them on the other, against the winner's curse.

**Our gap.** `FeedReader._track` in `ingest/game.py` (around L121–143) keeps positions only for players holding a sniper (`sniper_positions`).

**Backend.**

1. Ingest: a `positions` table (game, round, t, player, team, x, y), sampled every 2 s for every live player, beside `_track`. First measure the rows, the ingest time and the build database size on one season.
1. `services/clock.py`: per team, window, map, side and bin, the rounds with a player in each cell over the rounds live in that bin (Ghost Tape's `liveIn`). Keep cells with n ≥ 8 and 10+ points over the league.
1. `Feature.clock`, per map. Use our held-out split (`later_games`) instead of `crossFit`; it does the same job.

**Frontend.** Bin chips (0–10 s ... 60 s+, after plant) on the Habits map: each tap changes the data, no autoplay and no scrubber. Habit sentences per bin.

**Done when** the size and ingest time are recorded in decisions.md, and Habits shows clock cells per bin.

______________________________________________________________________

## W8. Do their anchors rotate off a fake?

**The finding.** "After 2+ utility at A, their B anchor leaves within 6 s in 17/32 rounds (league 27%). Later series agree: 6/13."

**How others built it.** Bait:

- [`triggers.py` `anchors` L52–66](https://github.com/suganthikannan093-hue/bait/blob/4bb51c68cde0099e2ef5807a4403486652394629/bait/triggers.py#L52-L66): at 15 s, each defender's anchor is the site zone they hold, if they were there at 2 of 3 checks over the last 5 s.
- [`rotation_records` L128–140](https://github.com/suganthikannan093-hue/bait/blob/4bb51c68cde0099e2ef5807a4403486652394629/bait/triggers.py#L128-L140): for each trigger at another site, record whether the defender leaves (moves 15 m) and when.
- Triggers ([L10](https://github.com/suganthikannan093-hue/bait/blob/4bb51c68cde0099e2ef5807a4403486652394629/bait/triggers.py#L10)) are 1, 2+ and 3+ utility, a kill, or 3+ attackers seen.
- The [method](https://github.com/suganthikannan093-hue/bait/blob/4bb51c68cde0099e2ef5807a4403486652394629/docs/METHODOLOGY.md) uses Kaplan-Meier curves, a hazard model, and a fixed evidence rule: 70/30 split by series date, with 15+ train and 6+ held-out exposures that must agree.

**What we take.** Anchor and trigger definitions, and the "leaves within 6 s" share against the league with the held-out agreement rule. Skip survival curves and the hazard model (numpy), and skip per-player "fakeability" (individual players carry over weakly, by Bait's own result).

**Backend.** Needs W7's `positions`. `services/rotation.py` with per team, map and site:

- exposures and leaves within 6 s, for each trigger kind;
- the league rate for the same situation;
- the held-out share on the later series.

Shown only when n ≥ 15 train and ≥ 6 held out, and both point the same way.

**Frontend.** Cards on Habits under "Do they rotate off a fake?", with the counter: "Show 2 utility at A, then hit B."

**Done when** cards appear only where the held-out rule passes, and the Accuracy page lists the rotation test.

______________________________________________________________________

## W9. Who wins and loses the opening duel?

**The finding.** "zekken takes the opening duel most: won 41 of 70 (59%)."

**How others built it.** Setpiece, [`PlayerLine` L71–75](https://github.com/sourishv/setpiece/blob/d6c449a23fb0643853ed8219f5f7a943174a07ae/src/main/kotlin/setpiece/Analysis.kt#L71-L75) (first kills and first deaths per player and side) and the [finding text, L565–573](https://github.com/sourishv/setpiece/blob/d6c449a23fb0643853ed8219f5f7a943174a07ae/src/main/kotlin/setpiece/Analysis.kt#L565-L573): the player with the most opening duels (10+ rounds) and their win share.

**What we change.** Skip ADR, KAST and headshot share: we have no damage or assist data, and a stat table is display, not analysis.

**Backend.** In `services/players.py`, the first kill of each round from `kills` (lowest `t`). Per player: `opening_won: Rate` (x = first kills, n = opening duels), only for players with 2+ kept maps (the floor).

**Frontend.** One column on the Players table and one sentence above it for the player with the most duels.

**Done when** the Players page shows the line for every listed player with 8+ duels.

______________________________________________________________________

## Order

The frontend refactor owns the route files, and lane D owns `backend/**`, until its Phase 4 merges (frontend-refactor.md). This work starts after that, unless the owner opens lane D for the backend parts earlier.

| Phase | Widgets | Why this order |
| -- | -- | -- |
| 1 | W1, W5, W9 | Data already in the build database, one new stored feature each, no new storage shape |
| 2 | W2, W3 (near-only) | The analysis core; both need W1's sites, and W2 needs a new held-out test |
| 3 | W4 | Largest storage change; measure the size after phase 2 |
| 4 | W6, then W3 with aim, then W7, then W8 | Ingest changes; W8 needs W7 |

## Steps for every new stored feature

1. A `Feature` value in `schemas/enums.py` and a schema `<Name>Out` in `schemas/`.
1. `services/<name>.py` with `build(conn, team, window[, map_name])`, reading the build database with SQLAlchemy Core like the other services.
1. Register it in `export/build.py` (and in `SLICE_FEATURES` when it is per map), and add its rules to the leak scan in `export/check.py`.
1. Add the route in `api/routes/team.py`, then run `uv run val-scout openapi`, and `npm run api` in `frontend/`.
1. Add a unit test on fixture data and an integration test of the route. The e2e suite's JSON checks cover the new route once it is documented.
1. Build the frontend section phone first (375 px), with its own filters, its `x/n` and the thin flag. Add e2e at 375, 768 and 1440 px.
1. Write the decision (thresholds, floor, what is a claim) as a new section in `decisions.md`, and the endpoint in `backend-guide.md`.

## Fitting the widgets into the refactored frontend

Decided 2026-12-14: plan now, build the frontend after the frontend refactor (docs/plans/frontend-refactor.md) finishes Phase 4. The backend goes ahead now.

Why after Phase 4, not sooner:

- Phase 2 moves every page to `/teams/$team/<page>` (new route files), and Phase 3 moves the filter hooks out of `page-filters.tsx` into `lib/page-scope.ts` and rewrites the Report, Start tiles and the pages' prefetch. A widget section built before then is built on files that move.
- Phase 4 splits `dash.tsx` (16 importers) and moves every importer to the split files. A widget built during Phase 4 adds importers that lane would have to chase.
- No refactor lane edits `backend/**`, so the backend half of each widget does not wait.

### Backend (bury7, now)

- Each widget's backend lands on `main` through its own pull request, following "Steps for every new stored feature", up to `uv run val-scout openapi`. Only additive contract changes (new routes, new optional fields), so the refactor branch never breaks on a regenerated client.
- Not yet pushed on 2026-12-14. When it is, fill in each widget's row below: route, schema, filters.
- `refactor/frontend-quality` does not yet have `main`'s #44 (`not_recorded`) or #45. They come in with lane D's contract pull request (if bury7 opts in during the refactor) or when the refactor merges into `main`, whichever is first. Then `npm run api`, and `error-screens.tsx` maps `not_recorded`.

### Frontend (after Phase 4)

Prerequisites: Phase 4 merged and gated; the widget's backend merged and present on the branch the lane starts from; `generated.ts` regenerated by lane D.

Each lane adds one section file under `components/scout/widgets/`, places it on its page's route file, reads filters through `lib/page-scope.ts`, and adds its e2e as `e2e/w<N>-*.spec.ts` at 375, 768 and 1440 px. `error-screens.tsx`, `e2e/app.ts` and `e2e/helpers.ts` stay lead-only; a lane that needs a change there writes it under "For lead" in its pull request.

| Wave | Lane | Widget | Page file after the refactor | Runs beside | Route, schema, filters |
| -- | -- | -- | -- | -- | -- |
| 1 | W1 | Where do they plant, by buy? | `routes/teams.$team.overview.tsx` | W5, W9 | when pushed |
| 1 | W5 | Where does their Operator kill from, and where does it die? | `routes/teams.$team.operator.tsx` | W1, W9 | when pushed |
| 1 | W9 | Who wins and loses the opening duel? | `routes/teams.$team.players.tsx` | W1, W5 | when pushed |
| 2 | W2 | What gives their site away? | `routes/teams.$team.habits.tsx` | W3 | when pushed |
| 2 | W3 | Does hitting this setup early pay? (near only) | `routes/teams.$team.counters.tsx` | W2 | when pushed |
| 3 | W4 | Buy filter on habits, utility map and spots | `lib/page-scope.ts` (a `buy` key), `page-filters.tsx`, the habits, utility and spots route files | alone | when pushed |
| 4 | W6 | Which way do they aim it? | `routes/teams.$team.spots.tsx` | W7 | when pushed |
| 4 | W3 | The aim part of W3 | `routes/teams.$team.counters.tsx` | W7 | when pushed |
| 4 | W7, then W8 | Where are they at 10 s, 20 s, 30 s?; Do their anchors rotate off a fake? | `routes/teams.$team.habits.tsx` | W6, W3 | when pushed |

Each wave follows the refactor's workflow: one worktree and dev port per lane, the lane gate, a pull request into the integration branch, squash merge in the order above, then the phase gate with the full local e2e suite. The Start page gets a widget tile only when asked.
