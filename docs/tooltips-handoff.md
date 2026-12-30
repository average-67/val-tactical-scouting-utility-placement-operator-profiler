# Tooltips: handoff

Every tooltip of Vantage is being rebuilt on the branch `refactoor-tooltips`: pictures, icons and small charts in the app's own colours in place of plain text. The same work runs in the sibling app Lookout (`average-67/lookout`, branch of the same name), because about 280 frontend files are byte for byte the same in both repos. This file is for whoever goes on with it. It is updated with every push.

## State

- Wave 0, audit: done. The table is at the end of this file.
- Wave 1, foundation: done. One layer opens and draws every tooltip of the page: labels, cards, bars, the neutral colours, mouse, keyboard and touch. The shared parts all use it. The texts are still the old ones, on the new surface.
- Wave 2, picture cards, the other charts, the builders, the frame of the app: open.
- Wave 3, every page moved to the new cards, then the old code deleted: open.
- Wave 4, review in the running app by somebody new: open.

The branch starts from `main`. Before the work, on a clean checkout, the type-check, lint, format check, tests and build all passed, so there is no old failure to leave alone.

## What is left

- [ ] `components/shared/tip-chart.tsx` draws bars only. The cut bar, the line and the ring are missing.
- [ ] `lib/stats/tip-cards.ts`, the builders for the usual cards, is not written.
- [ ] `components/design/tip-infos.tsx` and `tip-charts.tsx` hold one sample each.
- [ ] Every row of the table below with the state "open".
- [ ] After that: delete the old helpers in `lib/stats/tip.ts` (`tip`, `gamesLine`, `againstLine`, `gapLine`, `pointsLine`, `shareTip`) and the branch for texts with line breaks in `components/shared/tip-body.tsx`.

## See it

1. Start the API in the repo root: `uv run val-scout serve` (port 8200, needs a data file in `backend/data/`).
1. In `frontend/`: `npm ci`, then `npm run dev`.
1. Open `http://localhost:5174/design` and go to "Tooltips". It shows each type open in place and as something to point at, in the colours of the game and in the neutral ones. The switch at the top of that page shows few games and no games, and it has the switch for dark and light. The numbers there are made up; they are on that page only.

## How it works

| File in `frontend/src/` | What it does |
| -- | -- |
| `lib/stats/tip.ts` | The type `TipCard` and what follows from it: `tipText` (the card as plain lines), `tipWords` (what a screen reader hears), `rowsOf` |
| `lib/stats/tip-cards.ts` | Builders for the usual cards. Not written yet, see "What is left" |
| `lib/app/tips.ts` | `tipOn(tip)`: what a page spreads on an element to give it a tooltip |
| `components/shared/tip-layer.tsx` | The one bubble of the page: which tooltip, when, where. Mounted in `components/app/shell.tsx` |
| `components/shared/tip-body.tsx` | Draws a label or a card |
| `components/shared/tip-chart.tsx` | Draws the four small charts: bars, one cut bar, line, ring |
| `components/shared/hint.tsx` | `Tip` wraps one child. `Hint` is something else: a note that opens on a press and may hold a link |
| `components/map/map-tip.tsx` | The bubble on a map; it draws the same card |
| `styles/tips.css` | The neutral colours, the entrance, the draw-in |
| `styles/index.css` | All colours, fonts, corners and shadows; the set of this app is under `[data-game="val"]` |

Pictures: `AgentIcon`, `AbilityIcon`, `RoleIcon`, `Gun`, `MapImage` and `Flag` in `components/shared/`, `TeamBadge` in `components/teams/`. The files are in `frontend/public/val` and `frontend/public/flags`; team badges come from the API.

## Add a tooltip

A label, one line of text:

```tsx
import { tipOn } from '@/lib/app/tips'

<button type="button" aria-label="Undo" {...tipOn({ title: 'Undo', keys: 'Ctrl Z' })}>
```

A card. It is plain data, so the page says what it knows and nothing about how it looks:

```tsx
<li
  tabIndex={0}
  {...tipOn({
    title: 'Jett',
    sub: 'Duelist, picked',
    picture: <AgentIcon name="jett" size={36} />,
    value: '39%',
    count: '12/31 maps',
    chart: { kind: ChartKind.bars, bars: [{ part: 39, line: 28 }] },
    rows: [{ league: true, name: 'League', value: '28%', note: '1,204 maps' }],
    unit: 'maps',
  })}
>
```

An element that needs its own `ref` passes it as the second argument, `tipOn(tip, ref)`. The thing pointed at must be able to take the keyboard focus when the card says more than the page prints.

Which type:

- **Label**, one line: icon buttons and short hints. Pass a string.
- **Info**: something with an identity (agent, gun, map, player). Picture, name, two to four values.
- **Chart**: a number with a history or a breakdown. The value and one small chart.

The rules for the words and the look are in `docs/design.md` under "Tooltips". The short form: the title says what is counted, the number comes first and its count behind it, every number has its sample, a card uses the colours of the thing pointed at, and it does not draw the same picture again.

## Decisions

- **No chart library.** There was none, and the owner chose small HTML and SVG charts of our own over adding Recharts. They need no download and take the tokens as they are.
- **No shadcn tooltip or chart part to build on.** `components/ui/` holds hand-written parts in the shadcn shape, but neither of these two. The look of the shadcn chart tooltip is rebuilt with our tokens.
- **One layer for the page, not a component for each tooltip.** A page has up to 250 of them. `tipOn` keeps the card in a `WeakMap`; nothing is drawn until a bubble opens. Radix Tooltip is gone, because it does not open on touch.
- **`data-tip` stays** as the plain text of the card. The browser tests and the check "a percent needs its sample" read it. Only `tipOn` writes it.
- **The bubble can be pointed at.** It stays open while the pointer rests on it (WCAG 2.2, 1.4.13), so somebody with a magnifier can read it. Nothing in it can be clicked.
- **Touch**: a tap opens a tooltip on things that do nothing else. On links and buttons a tap does its job, and holding for 350 ms opens the tooltip.
- **Neutral colours** (`data-tip-theme="neutral"`) are for the frame of the app: sidebar, header, filters, the report editor. Each repo has only the colours of its own game, so the demo shows that game and neutral. For the other game, open the sibling app.
- **A share keeps its bar with the league line in the card**, also over a row that has such a bar. The owner approved it in the table. Everywhere else a card does not draw the picture again that the pointer is on: it shows what stands behind it.
- **The league is a line, never a second bar.** That is the rule of `docs/design.md`; the first plan said two bars in a few places.
- **Few cases** are faded and say "Fewer than 8" by themselves, and no gap to the league is claimed for them.

Rows of the table below that changed their type after the owner's OK, after five fresh readers had checked the plan against the code:

- A few charts would only have drawn the same picture again: the strip over the ten last results, the rounds of a map and the lines in gap charts. They are a label or rows now.
- Wherever the plan said two bars, one for the team and one for the league, it is one bar with the league line. Leads with a sign and clock times have rows only.
- A ring has two to four parts. With more parts it is one cut bar.
- Notes behind a title or a word stay popovers that open on a press; only their surface is new.
- `matchup/difference-map.tsx` was missing in the table and is in it now.
- `operator/gun-map.tsx` has two different tooltips and two rows.

## Known problems

- A small thing with a tooltip inside a card that is one big link does not open it by tap on a phone: the browser gives the tap to the link. What matters there has to be on the card's own tooltip or on the page.
- The bubble on a map cannot be pointed at, and the marks of a map take no keyboard focus. The same numbers are in the list beside the map.
- An open tooltip follows a change of its text. If only its picture changes, it keeps the old picture until it opens again.
- Popovers that open out of the frame (the display menu, the lists of the filters) sit outside the neutral container, so a chart in a tooltip there would take the game's colours. Today they hold labels only.
- Touch was checked with the touch mode of Chrome, not on a real phone, and the words for screen readers in the page, not with a real screen reader.

## Popover candidates

A tooltip holds nothing to click. These spots want a link or a button and stay `Hint` popovers:

Not listed yet: comes with wave 2.

## Better with new data

These would need a new request or a new picture, so they are not built:

Nothing so far.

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

The app needs no gitignored env file, so there is no `.worktreeinclude`. Agents worked in `.claude/worktrees/`, which git ignores.

## The table: every tooltip before the work

Line numbers are those of the branch point on `main` (ad5c0cdf). Paths are under `frontend/src/`.

### Shared parts, the same file in both apps

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/app/display-menu.tsx:76` | Name of the look option | name, icon | Label | open |
| `components/app/theme-toggle.tsx:10` | "Switch to light theme" | theme | Label | open |
| `components/app/winter/figures.tsx:70` | Name of what the snowman wears | name | Label | open |
| `components/dash/last-matches.tsx:59` | "6/10 series" | wins, series, order of the last results | Label: the ten results already stand under it | open |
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
| `components/shared/columns.tsx:85, 92` | Step text from the page | parts with value and colour | Passes on the card of a step: its parts as a ring or a cut bar | open |
| `components/shared/date-text.tsx:9` | Full date | date | Label | open |
| `components/shared/gap-chart.tsx:126` | Step text from the page | all steps with gaps | Passes on the card of a step: the amounts behind the gap | open |
| `components/shared/gap-list.tsx:68` | Value, gap to the league, sample | value, league, icon | Rows: own, league, gap; a bar only for amounts | open |
| `components/shared/heat-cell.tsx:33, 43` | Row and column, cases | share | Chart: one bar | open |
| `components/shared/hero.tsx:144` | Text of a headline number | share or value, league, sample | Chart when it is a share, else Info without a picture | open |
| `components/shared/hero.tsx:286, 290` | "12/20 rounds" | share | Label | open |
| `components/shared/holds-up.tsx:41` | Test result in words | result, ours, guess, sample | Chart: our score beside a guess, one line of words | open |
| `components/shared/icon-shares.tsx:29` | Name, cases, league | icon, share, league | Info: icon, share, league | open |
| `components/shared/layout.tsx:19` | What a block says and how it counts | lead and sub texts | Note that opens on a press, new surface. Some texts hold links, so it stays a popover | open |
| `components/shared/league.tsx:15` | "League" | none | Label | open |
| `components/shared/legend.tsx:29` | What the mark means | name, colour | Label with its colour mark | open |
| `components/shared/photo-tile.tsx:77, 86` | Text from the page | picture, share | Info: rows only, the tile already shows the picture | open |
| `components/shared/photo-tile.tsx:56` | "12/20" | share | Label | open |
| `components/shared/pick-tiles.tsx:60` | Text from the page | picture, share | Info: rows only | open |
| `components/shared/player-flag.tsx:33` | Country name | flag | Label with the flag | open |
| `components/shared/plots.tsx:67` | Text from the page (Plot) | values with colours, picture | Chart: bars, one row for each value | open |
| `components/shared/plots.tsx:153, 351` | Name, two shares or a part of a whole (Mirror, SplitRing) | shares, colours | Chart: two bars; a ring for SplitRing | open |
| `components/shared/plots.tsx:289, 297` | Share, league (Ring) | share, league | Chart: bar against the league | open |
| `components/shared/row.tsx:168, 187` | Passes on the text of a row | from the page | Carrier, no text of its own | open |
| `components/shared/share.tsx:10` | "12/20 rounds" behind a percent | share | Label | open |
| `components/shared/share.tsx:70` | "12/20 rounds" | share | Label | open |
| `components/shared/stack.tsx:25` | Text of a part | all parts, colours | Passes on the card of a part: a ring or a cut bar, this part marked | open |
| `components/shared/stat.tsx:110` | Share, cases, league, hint | share, league | Chart: bar against the league | open |
| `components/shared/time-dots.tsx:99` | Time of a dot | seconds, league | Info: rows with clock times | open |
| `components/teams/team-counts.tsx:10` | "24 maps, 10 series" | counts | Label | open |
| `components/map/map-tip.tsx:29` | Frame of the bubble on a map | from the page | Carrier, no text of its own: gets the look of the new card | open |

### Only in Vantage

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/dash/widgets.tsx:133` | Player: kills, deaths, assists a map | agent icon, three averages, maps | Info: agent icon, 3 values | open |
| `components/dash/widgets.tsx:203, 237` | Rifle rounds, or rounds and maps won on a map | share, second gun, map shares | Chart: two bars | open |
| `components/economy/buy-card.tsx:11` | What a buy costs | text, gun picture | Note that opens on a press, new surface | open |
| `components/economy/buy-vs.tsx:44, 74` | Same | text, gun picture | Note that opens on a press, new surface | open |
| `components/economy/economy-answer.tsx:38` | Side, rounds, gap to the league | share, league, side | Chart: bar against the league | open |
| `components/economy/money-data.ts:31` | Round, credits, gap to the league, maps | both lines, 24 rounds | Chart: line of both amounts over the rounds, this one marked | open |
| `components/economy/round-by-round.tsx:41` | "Round 4: won" | all rounds of the map, winner | Label: the rounds already stand there | open |
| `components/economy/round-by-round.tsx:77` | "Against Fnatic" | badge, name | Info: badge, name, date | open |
| `components/economy/round-by-round.tsx:138` | Round, maps won | share for each round | Chart: bar with its maps | open |
| `components/habits/habit-board.tsx:64` | "This team", gap to the league | share, league | Chart: bar against the league | open |
| `components/habits/spike.tsx:129, 186` | Planter with share; map with plants, sites, wins | agent icon, shares by site, league | Info for a planter; Chart for a map: ring of the sites, wins in the rows | open |
| `components/map/heat-map.tsx:54` | Place, count | place, count, total | Info without a picture | open |
| `components/match/parts.tsx:91` | First kills on a map | share | Chart: one bar | open |
| `components/match/players.tsx:35` | Player on agent, K, D, A, damage, rounds | agent icon, 5 values | Info: agent icon, 4 values | open |
| `components/match/round-strip.tsx:84` | Round, result, score, chance | end mark, score, chance for each round | Chart: line of their chance over the rounds, this one marked | open |
| `components/match/round-strip.tsx:131` | Team name | badge | Label | open |
| `components/match/used-most.tsx:29` | Ability, casts, caster, rounds | ability icon, casts, share | Info: ability icon, 3 values | open |
| `components/matchup/duels.tsx:93` | "a against b", kills | both players, two shares | Chart: two bars | open |
| `components/matchup/matchup-data.tsx:37` | What clears it: ability list | ability icons, casts | Info: row for each ability with its icon | open |
| `components/operator/gun-map.tsx:86` | Share of gun kills, best player | gun picture, share, player | Chart: bar, the player as a row | open |
| `components/operator/gun-map.tsx:150` | Rounds with the gun, league | gun picture, share, league | Chart: bar against the league | open |
| `components/operator/operator-data.tsx:44` | Share, league | share, league | Chart: bar against the league | open |
| `components/operator/operator-extras.tsx:48` | Buy tier by side, league, won | two sides, league, won | Chart: attack and defence bars, league, won | open |
| `components/operator/operator-extras.tsx:83` | Who had the gun last | agent art, maps | Info: agent icon, maps | open |
| `components/operator/operator-sections.tsx:157` | Agent, rounds held | agent art, share | Info: agent icon, share | open |
| `components/players/big-rounds.tsx:53` | Player, key round, share | share | Chart: one bar | open |
| `components/players/player-card.tsx:70` | Agent: maps played and won | agent icon, two shares | Info: agent icon, 2 values | open |
| `components/players/player-card.tsx:98, 110, 115` | K/D, ADR, KAST with meaning | kills, deaths, assists, share | Info for K/D and ADR; Chart: one bar for KAST | open |
| `components/players/player-card.tsx:127` | Why a play style fits | text | Note that opens on a press, new surface | open |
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
| `components/utility/usage.tsx:217` | Player: uses a map by kind | 8 kinds with colours | Chart: one bar cut into the kinds | open |
| `components/utility/utility-extra.tsx:113` | Row and time span, rounds | share | Chart: one bar | open |
| `components/utility/utility-extra.tsx:151` | Combo, rounds | ability icons, share | Info: ability icons, share | open |
| `components/utility/utility-sections.tsx:110, 122` | Rounds there, league; casts timed | share, league | Chart: bar against the league; Label for the time | open |
| `components/utility/utility-tiles.tsx:51` | Ability: rounds, casts, buy phase | ability icon, shares | Info: ability icon, 3 values | open |
| `components/veto/map-rates.tsx:51` | Map: banned, first, later, picked, decider | map picture, 5 shares | Chart: ring of banned, picked and decider, the rest unlit | open |
| `components/veto/veto-steps.tsx:40` | Sentence of a veto step | map picture, team, action | Info: map picture, team | open |
| `hooks/use-head-art.ts:57, 70` | Map record or agent of a player | picture, share | Info: picture, record | open |
| `components/map/map-overlay.tsx:18` | Place on the map, percent and count, side, "Press to pin" | agent and ability icon, share, side | Info: agent or ability icon, share, side | open |
| `components/matchup/difference-map.tsx:36` | Both teams at a place of the map | names, two shares | Chart: two bars | open |
