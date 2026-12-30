# Tooltips: handoff

Every tooltip of Vantage is being rebuilt on the branch `refactoor-tooltips`. The same work runs in the sibling app Lookout (`average-67/lookout`, branch of the same name), because the shared files are byte for byte the same in both repos. This file is for whoever goes on with it. It is updated with every push.

## State

- Wave 0, audit: done. The table is at the end of this file.
- Wave 1, foundation (one tooltip layer, the label, the demo): open.
- Wave 2, the picture cards and the chart cards: open.
- Wave 3, every old tooltip moved to the new cards: open.
- Wave 4, review in the running app: open.

The branch starts from `main`. Before the work, on a clean checkout: type-check, lint, format check, tests and build all pass. Nothing failed that we should leave alone.

## Where things are

| What | Where |
| -- | -- |
| The one bubble for the page | `frontend/src/components/shared/tip-layer.tsx`, mounted in `components/app/shell.tsx`; it reads `data-tip` |
| Notes that open on a press | `frontend/src/components/shared/hint.tsx` |
| Tooltip texts | `frontend/src/lib/stats/tip.ts`; all texts are in the components, there are no translation files |
| Bubbles on a map | `frontend/src/components/map/map-tip.tsx` |
| Colours, fonts, corners, shadows | `frontend/src/styles/index.css`; the set of this app is under `[data-game="val"]`, the neutral base under `:root` |
| Sizes of marks and bars | `frontend/src/styles/widgets.css` |
| Pictures | `frontend/public/val` (agents, abilities, roles, guns, maps) and `frontend/public/flags`; team badges come from the API |
| Picture parts | `AgentIcon`, `AbilityIcon`, `RoleIcon`, `GunIcon` and the map images in `components/shared/` |
| Demo page | `/design` on the dev server (`frontend/src/routes/design.tsx`, `components/design/`) |

There is no chart library, and the owner chose not to add one: the charts in the cards are small SVG and HTML drawings of our own. `components/ui/` had no shadcn tooltip or chart part, so the shadcn look is rebuilt with our own tokens.

## Commands

From `frontend/`:

| What | Command |
| -- | -- |
| Install | `npm ci` |
| Type-check and build | `npm run build` |
| Lint | `npm run lint` |
| Format check | `npm run format:check` |
| Tests | `npm test` |
| Dev server | `npm run dev` |
| Browser tests | `npm run e2e` (needs a running app; `E2E_BASE_URL` and `CHROME` say where) |

The app needs its API on port 8200 (`uv run val-scout serve` in the repo root) and a data file in `backend/data/`. The app needs no gitignored env file, so there is no `.worktreeinclude`.

## Audit: every tooltip before the work

Line numbers are those of the branch point on `main`. The types:

- Label: one line of text.
- Info: a picture or icon, a name, two to four values.
- Chart: a value with one small bar, line, column or ring chart.

### Shared parts, the same file in both apps

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/app/display-menu.tsx:76` | Name of the look option | name, icon | Label | open |
| `components/app/theme-toggle.tsx:10` | "Switch to light theme" | theme | Label | open |
| `components/app/winter/figures.tsx:70` | Name of what the snowman wears | name | Label | open |
| `components/dash/last-matches.tsx:59` | "6/10 series" | wins, series, order of the last results | Chart: results as a small bar strip | open |
| `components/dash/last-matches.tsx:100` | Opponent, "Won: 2:1" | opponent, badge, score, day | Info: team badge, score | open |
| `components/filters/select.tsx:75` | Why a filter is off, or its hint | text | Label | open |
| `components/page-head/head-art.tsx:49` | Map or champion with its record | picture, wins, share | Info: picture, record | open |
| `components/page-head/head-kpis.tsx:24` | Share, cases, gap to the league | share, league | Chart: bar against the league | open |
| `components/report/board.tsx:282` | "x: the count on the tile it was copied from" | badge | Label | open |
| `components/report/kept.tsx:63` | "Data text: ..." | text | Label | open |
| `components/report/kept.tsx:152` | "Drag to move or copy it, press to move it one place earlier" | none | Label | open |
| `components/report/map-drop.tsx:81` | "Drag it, or use the arrow keys; Delete removes it" | none | Label | open |
| `components/report/panel-parts.tsx:130, 141` | "Undo (Ctrl+Z)", "Redo (Ctrl+Shift+Z)" | none | Label with a key mark | open |
| `components/report/panel.tsx:65` | Name of the entry | name | Label | open |
| `components/report/section-frame.tsx:74, 88, 99, 110` | Drag, copy, back to the data, delete | title | Label | open |
| `components/report/sheet-theme.tsx:47` | Name of the accent | name, colour | Label with a colour dot | open |
| `components/shared/bars.tsx:170, 269` | Name, cases, gap to the league (or two teams) | share, league, icon | Chart: bar against the league; two bars for PairBars | open |
| `components/shared/bento.tsx:211, 221` | "Whole row", "Smaller", "Drag to move" | none | Label | open |
| `components/shared/call-cards.tsx:156` | "12/20 rounds" | share, league | Chart: bar against the league | open |
| `components/shared/columns.tsx:85, 92` | Step text from the page | parts with value and colour | Chart: donut of the parts, value rows | open |
| `components/shared/date-text.tsx:9` | Full date | date | Label | open |
| `components/shared/gap-chart.tsx:126` | Step text from the page | all steps with gaps | Chart: line over all steps, this one marked | open |
| `components/shared/gap-list.tsx:68` | Value, gap to the league, sample | value, league, icon | Chart: two bars, own and league | open |
| `components/shared/heat-cell.tsx:33, 43` | Row and column, cases | share | Chart: one bar | open |
| `components/shared/hero.tsx:144` | Text of a headline number | share or value, league, sample | Chart when it is a share, else Info without a picture | open |
| `components/shared/hero.tsx:286, 290` | "12/20 rounds" | share | Label | open |
| `components/shared/holds-up.tsx:41` | Test result in words | result, ours, guess, sample | Chart: our score beside a guess, one line of words | open |
| `components/shared/icon-shares.tsx:29` | Name, cases, league | icon, share, league | Info: icon, share, league | open |
| `components/shared/layout.tsx:19` | What a block says and how it counts | lead and sub texts | Info without a picture. Has links in some texts: popover candidate, keeps opening on press | open |
| `components/shared/league.tsx:15` | "League" | none | Label | open |
| `components/shared/legend.tsx:29` | What the mark means | name, colour | Label with its colour mark | open |
| `components/shared/photo-tile.tsx:77, 86` | Text from the page | picture, share | Info: rows only, the tile already shows the picture | open |
| `components/shared/photo-tile.tsx:56` | "12/20" | share | Label | open |
| `components/shared/pick-tiles.tsx:60` | Text from the page | picture, share | Info: rows only | open |
| `components/shared/player-flag.tsx:33` | Country name | flag | Label with the flag | open |
| `components/shared/plots.tsx:67` | Text from the page (Plot) | values with colours, picture | Chart: bars, one row for each value | open |
| `components/shared/plots.tsx:153, 351` | Name, two shares or a part of a whole (Mirror, SplitRing) | shares, colours | Chart: two bars; donut for SplitRing | open |
| `components/shared/plots.tsx:289, 297` | Share, league (Ring) | share, league | Chart: bar against the league | open |
| `components/shared/row.tsx:168, 187` | Passes on the text of a row | from the page | Carrier, no text of its own | open |
| `components/shared/share.tsx:10` | "12/20 rounds" behind a percent | share | Label | open |
| `components/shared/share.tsx:70` | "12/20 rounds" | share | Label | open |
| `components/shared/stack.tsx:25` | Text of a part | all parts, colours | Chart: donut, this part marked | open |
| `components/shared/stat.tsx:110` | Share, cases, league, hint | share, league | Chart: bar against the league | open |
| `components/shared/time-dots.tsx:99` | Time of a dot | seconds, league | Info: rows with clock times | open |
| `components/teams/team-counts.tsx:10` | "24 maps, 10 series" | counts | Label | open |
| `components/map/map-tip.tsx:29` | Frame of the bubble on a map | from the page | Carrier, no text of its own: gets the look of the new card | open |

### Only in Vantage

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/dash/widgets.tsx:133` | Player: kills, deaths, assists a map | agent icon, three averages, maps | Info: agent icon, 3 values | open |
| `components/dash/widgets.tsx:203, 237` | Rifle rounds, or rounds and maps won on a map | share, second gun, map shares | Chart: two bars | open |
| `components/economy/buy-card.tsx:11` | What a buy costs | text, gun picture | Info: gun picture, limit | open |
| `components/economy/buy-vs.tsx:44, 74` | Same | text, gun picture | Info: gun picture, limit | open |
| `components/economy/economy-answer.tsx:38` | Side, rounds, gap to the league | share, league, side | Chart: bar against the league | open |
| `components/economy/money-data.ts:31` | Round, credits, gap to the league, maps | both lines, 24 rounds | Chart: line of both over all rounds | open |
| `components/economy/round-by-round.tsx:41` | "Round 4: won" | all rounds of the map, winner | Chart: rounds as a bar strip, this one marked | open |
| `components/economy/round-by-round.tsx:77` | "Against Fnatic" | badge, name | Info: badge, name, date | open |
| `components/economy/round-by-round.tsx:138` | Round, maps won | share for each round | Chart: line over the rounds | open |
| `components/habits/habit-board.tsx:64` | "This team", gap to the league | share, league | Chart: bar against the league | open |
| `components/habits/spike.tsx:129, 186` | Planter with share; map with plants, sites, wins | agent icon, shares by site, league | Info for a planter; Chart: donut of the sites for a map | open |
| `components/map/heat-map.tsx:54` | Place, count | place, count, total | Info without a picture | open |
| `components/match/parts.tsx:91` | First kills on a map | share | Chart: one bar | open |
| `components/match/players.tsx:35` | Player on agent, K, D, A, damage, rounds | agent icon, 5 values | Info: agent icon, 4 values | open |
| `components/match/round-strip.tsx:84` | Round, result, score, chance | end mark, score, chance for each round | Chart: line of the chance, this round marked | open |
| `components/match/round-strip.tsx:131` | Team name | badge | Label | open |
| `components/match/used-most.tsx:29` | Ability, casts, caster, rounds | ability icon, casts, share | Info: ability icon, 3 values | open |
| `components/matchup/duels.tsx:93` | "a against b", kills | both players, two shares | Chart: two bars | open |
| `components/matchup/matchup-data.tsx:37` | What clears it: ability list | ability icons, casts | Info: ability icons | open |
| `components/operator/gun-map.tsx:86, 150` | Share of gun kills; rounds with the gun | gun picture, share, league, best player | Info: gun picture, share, league | open |
| `components/operator/operator-data.tsx:44` | Share, league | share, league | Chart: bar against the league | open |
| `components/operator/operator-extras.tsx:48` | Buy tier by side, league, won | two sides, league, won | Chart: attack and defence bars, league, won | open |
| `components/operator/operator-extras.tsx:83` | Who had the gun last | agent art, maps | Info: agent icon, maps | open |
| `components/operator/operator-sections.tsx:157` | Agent, rounds held | agent art, share | Info: agent icon, share | open |
| `components/players/big-rounds.tsx:53` | Player, key round, share | share | Chart: one bar | open |
| `components/players/player-card.tsx:70` | Agent: maps played and won | agent icon, two shares | Info: agent icon, 2 values | open |
| `components/players/player-card.tsx:98, 110, 115` | K/D, ADR, KAST with meaning | kills, deaths, assists, share | Info for K/D and ADR; Chart: one bar for KAST | open |
| `components/players/player-card.tsx:127` | Why a play style fits | text | Info without a picture | open |
| `components/players/player-card.tsx:174` | Gun, rounds | gun picture, share | Info: gun picture, share | open |
| `components/players/player-tables.tsx:27, 77, 87, 115` | K/D by side, by map, plays alone; column hint | side mark, map picture, values | Info: map picture or side mark; Label for the column | open |
| `components/players/players-fights.tsx:38, 51, 259` | Percent with cases; averages; maps played | share, totals | Chart: one bar for a percent; Info for averages | open |
| `components/players/players-fights.tsx:76, 83, 91, 99, 107, 115, 123, 131` | What a column means (8 texts) | text | Label | open |
| `components/players/players-fights.tsx:38, 51, 279` | Agent on a map: played, won, kills, deaths, place | agent icon, 5 values | Info: agent icon, 4 values | open |
| `components/players/trade-grid.tsx:35` | Two trade shares | two shares | Chart: two bars | open |
| `components/shared/agent-icon.tsx:15` | Agent name | agent and role icon | Info: agent icon, name, role | open |
| `components/shared/icons.tsx:49, 88, 196` | Ability, role or gun name | icon | Label with its icon | open |
| `components/shared/map-image.tsx:23` | Map name | map picture | Label | open |
| `components/shared/pair-table.tsx:81` | Passes on the text of a pair | from the page | Carrier, no text of its own | open |
| `components/teams/team-shares.tsx:28` | Team, "Won 3/5 maps" | badge, share | Info: badge, share | open |
| `components/utility/usage.tsx:124, 181` | Uses a map; kind with count | kind colour, count, maps | Info: colour mark, 2 values | open |
| `components/utility/usage.tsx:217` | Player: uses a map by kind | 8 kinds with colours | Chart: donut of the kinds | open |
| `components/utility/utility-extra.tsx:113` | Row and time span, rounds | share | Chart: one bar | open |
| `components/utility/utility-extra.tsx:151` | Combo, rounds | ability icons, share | Info: ability icons, share | open |
| `components/utility/utility-sections.tsx:110, 122` | Rounds there, league; casts timed | share, league | Chart: bar against the league; Label for the time | open |
| `components/utility/utility-tiles.tsx:51` | Ability: rounds, casts, buy phase | ability icon, shares | Info: ability icon, 3 values | open |
| `components/veto/map-rates.tsx:51` | Map: banned, first, later, picked, decider | map picture, 5 shares | Chart: donut of ban, pick, decider | open |
| `components/veto/veto-steps.tsx:40` | Sentence of a veto step | map picture, team, action | Info: map picture, team | open |
| `hooks/use-head-art.ts:57, 70` | Map record or agent of a player | picture, share | Info: picture, record | open |
| `components/map/map-overlay.tsx:18` | Place on the map, percent and count, side, "Press to pin" | agent and ability icon, share, side | Info: agent or ability icon, share, side | open |
