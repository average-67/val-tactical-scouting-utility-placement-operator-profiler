# Tooltips: handoff

Every tooltip of Vantage was rebuilt on the branch `refactoor-tooltips`: pictures, icons and small charts in the app's own colours in place of plain text. The same work was done in the sibling app Lookout (`average-67/lookout`, branch of the same name), because about 300 source and test files of the frontend are byte for byte the same in both repos. This file is for whoever goes on with it. It is updated with every push.

## State

- Wave 0, audit: done. The table is at the end of this file.
- Wave 1, foundation: done. One layer opens and draws every tooltip of the page: labels, cards, the neutral colours, mouse, keyboard and touch.
- Wave 2: done. Cards with pictures, the charts (bars, one cut bar, line, ring), the builders in `lib/stats/tip-cards.ts`, the shared parts, the pictures at the top of a page, the maps and the frame of the app.
- Wave 3, the texts of the pages: done for every row of the table. The old helpers for texts with line breaks are deleted, and `tests/design-kit.test.ts` fails when a page writes `data-tip` or a native `title` itself.
- While the pages were in work the owner looked at them and set six rules (see "The six rules"). All pages follow them.
- `/design` shows every shared part as the pages draw it now, with the tooltips next to it.
- After the pages came more wishes of the owner, all built: one look for the two teams of the left bar and for the cards of `/teams`, a light along the edge of those cards, Head to head without the button "The other team is not in the data", "Past meetings" with the picture cards of the sibling app, the colours of the habit board on "Habits", a list of buys on Weapons that no longer splits the full buys by map, and no text in a tooltip larger than its title.
- Wave 4, review in the running app: done, in four rounds, by agents that wrote none of this. They looked at the facts of every card, at the pages as a coach, as a designer and as the next developer, at the code, at other teams and other states of the pages, at mouse, finger, keyboard and the words for a screen reader, and at the fixes themselves. What they found is fixed or stands under "Known problems".
- The owner asked for the pull request into `main` on 2026-12-31. Both apps go in together, because they share the files.
- `main` is merged in up to #215. Type-check, lint, format check, unit tests and build pass.
- Browser tests (`npm run e2e`), run once at the end on the finished build: 35 of 45 pass, 10 fail. The same 10 fail on `main` with the same data, so none is new; see "Known problems". After the last wishes the tests of the pages they changed (`teams`, `matchup`, `report`, `operator`) ran again on the new build: 15 of 16 pass, and the one that fails is among the 10.

The branch starts from `main`. Before the work, on a clean checkout, the type-check, lint, format check, tests and build all passed, so there is no old failure to leave alone.

## What is left

- [ ] A person who reads the code. The reviews were done by agents; besides the owner nobody has read it yet.
- [ ] A real phone: tap, hold for 350 ms, scroll with a tooltip open (`lib/app/tip-events.ts`, `touch`). Only the touch mode of Chrome was used.
- [ ] A real screen reader (`lib/app/tip-events.ts`, `describer`; the words come from `tipWords` in `lib/stats/tip.ts`). Only the words in the page and the accessibility tree of Chrome were read.
- [ ] The list "Popover candidates": decide which of them get a link. The list says what each of them needs.
- [ ] The list "Better with new data": each point says what it needs.
- [ ] The texts of pages under "Known problems" that were wrong before this work: `components/veto/veto-answer.tsx`, `components/veto/veto-sections.tsx`, `components/dash/widgets.tsx`.

## See it

1. Have a data file: `backend/data/app.duckdb`. It is not in git. "Run it" in README.md says how `ingest` and `export` make it from the GRID files.
1. Start the API in the repo root: `uv run val-scout serve` (port 8200).
1. In `frontend/`: `npm ci`, then `npm run dev -- --port 5174`. The dev server gets its data from port 8200 (`server.proxy` in `frontend/vite.config.ts`).
1. Open `http://localhost:5174/design` and go to "Tooltips". It shows each type open in place and as something to point at, in the colours of the game and in the neutral ones. The switch at the top of that page shows few games and no games, and it has the switch for dark and light. The numbers there are made up; they are on that page only.

## How it works

| File in `frontend/src/` | What it does |
| -- | -- |
| `lib/stats/tip.ts` | The type `TipCard` and what follows from it: `tipText` (the card as plain lines), `tipWords` (what a screen reader hears), `rowsOf` |
| `lib/stats/tip-cards.ts` | Builders for the usual cards: `shareCard`, `pairCard`, `valueCard`, `partsCard`, `sumCard`, `seriesCard`, `countTip`; for a row of a card `shareRow`, and `rowOf` to turn a card into a row; for a cell with two numbers `cellCard`, which takes the card of each half (`HalfTips`) |
| `lib/app/tips.ts` | `tipOn(tip)`: what a page spreads on an element to give it a tooltip |
| `components/shared/tip-layer.tsx` | The one bubble of the page: which tooltip, when, where. Mounted in `components/app/shell.tsx` |
| `lib/app/tip-target.ts` | Which element answers the pointer, and `onlyNew`: what stands at the place is left out of the card |
| `lib/app/tip-events.ts` | When it opens and closes: mouse, keyboard, touch, scrolling |
| `components/shared/tip-body.tsx` | Draws a label or a card |
| `components/shared/tip-chart.tsx` | Draws the four small charts: bars, one cut bar, line, ring |
| `components/shared/hint.tsx` | `Tip` wraps one child. `Hint` is something else: the longer note behind a title or a word. It is a popover and opens under the mouse, on focus and on a tap |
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

A share with the league, from a builder. That is most of them:

```tsx
import { tipOn } from '@/lib/app/tips'
import { shareCard } from '@/lib/stats/tip-cards'

<li tabIndex={0} {...tipOn(shareCard('Full buy', buy.won, { unit: 'rounds', league: buy.league_won }))}>
```

A card of your own. It is plain data, so the page says what it knows and nothing about how it looks:

```tsx
<li
  tabIndex={0}
  {...tipOn({
    title: 'Jett',
    sub: 'Duelist, picked',
    picture: <AgentIcon name="jett" size={36} />,
    value: '39%',
    league: { value: '28%', count: '1,204 maps' },
    count: '12/31 maps',
    unit: 'maps',
    rows: [
      { name: 'Attack', look: 'bg-chart-1', value: '54%', note: '27/50 rounds' },
      { name: 'Defence', look: 'bg-chart-2', value: '48%', note: '24/50 rounds' },
    ],
  })}
>
```

- Hand over the full card. The layer takes out what the place itself prints and draws (`onlyNew` in `lib/app/tip-target.ts`). It knows a drawn share by the attribute `data-bar`: `ShareBar`, `Ring` and their like have it, a drawing of your own needs `data-bar=""`.
- A row with several bars or numbers: give each of them its own `tipOn`, and the row a card with `parts`, so one stop of the keyboard gets them all. `PairBars` in `components/shared/bars.tsx` does that, and `Plot` takes `barTips` and `noteTip`.
- An element that needs its own `ref` passes it as the second argument, `tipOn(tip, ref)`.
- The thing pointed at must be able to take the keyboard focus when the card says more than the page prints.

Which type:

- **Label**, one line: icon buttons and short hints. Pass a string.
- **Info**: something with an identity (agent, gun, map, player). Picture, name, two to four values.
- **Chart**: a number with a history or a breakdown. The value and one small chart.

The rules for the words and the look are in `docs/design.md` under "Tooltips". The short form: the title on the left says what is counted, the number stands on the right of the same line, its sample under it, every number has a sample, and a card uses the colours of the thing pointed at.

## The six rules

The owner set them while looking at the new cards on the real pages. They win over the table at the end of this file.

- **Rule 1. A tooltip says what the page does not say.** It never draws again what is drawn under the pointer, and never only repeats the name and the number that stand there. A chart in a card is always a second picture: the parts behind the number, the run behind one step. Where the page knows nothing more, the tooltip is a small label with the samples, "40/47 rounds", or "2/13 series, 🏆 151 series" where the page prints both percents. Where nothing is left, nothing opens.
- **Rule 2. No brackets** in a tooltip.
- **Rule 3. The league is the trophy with its percent right beside the percent of the team**, "85% 🏆 71%". Never the word, never a row of its own. Another side ("the role", another region) stands there by its short name.
- **Rule 4. No gap in words.** No "14 points more than the league", no "0:32 faster", no "pts". The two numbers say it.
- **Rule 5. A calm head.** The title on the left and the number on the right of one line, the samples on the line under it. In a row the sample of the team stands behind both percents: "63% 🏆 70% 76/120 rounds". Nothing is larger than the title, which is 14 px (`text-body`), and `tests/design-kit.test.ts` checks that.
- **Rule 6. One tooltip, one thing.** It speaks for the thing under the pointer. On the map icon with "45" it says "Maps", not "45 maps, 19 series". Every bar of a plot, every name and every percent has its own. A card may add one thing more, the parts behind this number or one comparison, and only what the widget does not print.

## Decisions

- **No chart library.** There was none, and the owner chose small HTML and SVG charts of our own over adding Recharts. They need no download and take the tokens as they are.
- **No shadcn tooltip or chart part to build on.** `components/ui/` holds hand-written parts in the shadcn shape, but neither of these two. The look of the shadcn chart tooltip is rebuilt with our tokens.
- **One layer for the page, not a component for each tooltip.** A page has up to about 450 of them. `tipOn` keeps the card in a `WeakMap`; nothing is drawn until a bubble opens. Radix Tooltip is gone, because it does not open on touch.
- **`data-tip` stays** as the plain text of the card. The browser tests and the check "a percent needs its sample" read it. Only `tipOn` writes it.
- **The bubble can be pointed at.** It stays open while the pointer rests on it (WCAG 2.2, 1.4.13), so somebody with a magnifier can read it. Nothing in it can be clicked.
- **Touch**: a tap opens a tooltip on things that do nothing else. On links and buttons a tap does its job, and holding for 350 ms opens the tooltip.
- **Neutral colours** (`data-tip-theme="neutral"`) are for the frame of the app: sidebar, header, filters, the report editor. Each repo has only the colours of its own game, so the demo shows that game and neutral. For the other game, open the sibling app.
- **The page hands over the full card, the layer takes out what is there already.** So a shared part needs no switch for "the page prints this", and `data-tip` keeps the whole text for tests and screen readers. The first plan kept the bar in the card, also over a row with the same bar; the owner took that back (rule 1).
- **A row is one stop for the keyboard.** The pointer gets the small tooltip of the part it is on. Somebody with a keyboard would need five stops in one row for that, so the card of the row carries them as `parts`, and only the keyboard reads those.
- **A cell with two numbers, "3 × 5", has two tooltips.** Each half says whose number it is (`HalfTips`), and `cellCard` puts both into the card of the cell for the keyboard. The left half of the cell belongs to the left number and the right half to the right one, so a finger does not have to hit the digits; for that the cell needs the class `relative` (`Counts` in `components/shared/pair-counts.tsx`).
- **Escape closes one thing at a time**: an open tooltip first, then a place pinned on a map. An open dialog, a menu or a drag takes the key before that place does. Pressing a button with Enter or Space closes its tooltip, the same as a click.
- **A link or a button over a whole row does not hide the parts.** The layer looks under it (`underPointer` in `lib/app/tip-target.ts`), so a bar or a flag in such a row still answers the pointer and the finger. Where nothing under it has a tooltip, as on the call cards of Start, the link opens its own.
- **The league is a line, never a second bar.** That is the rule of `docs/design.md`; the first plan said two bars in a few places.
- **A row has its own field for the league** (`league` in `TipRow`), so the sample behind it is always the one of the team. A row that knows only the league shows its percent with the trophy in the place of the number.
- **A label stands near the mouse.** On a wide row or a high column the bubble opens where the pointer is, not in the middle of the thing (`near` in `lib/app/tip-place.ts`).
- **A date opens a tooltip only when there was news on that day**, a new patch or a new five. The day itself is on the page.
- **A flag names its country only.** The region follows from it.
- **Few cases** are faded and say "Fewer than 8" by themselves.
- **For the keyboard a card stands over the thing or under it, and beside it where a low window has no room for either** (`placeTip` in `lib/app/tip-place.ts`). Where it would still cover a large thing, it stands at the part of it that has the focus. A note stands beside its title, over it in a window under 1024 px, and a long one scrolls.
- **The two teams of the left bar are one part** (`components/app/side-team.tsx`): the same card and the same hover, only the size differs. The cross on the right says that a click chooses another team. It shows under the mouse, on focus and always on a touch screen. The opponent keeps its colours on pages that do not use it. The cards of `/teams` answer like the rows of "Last matches", and a light follows the pointer along their edge like on a widget (`lib/app/edge-light.ts`). Every tile has that light, a link or not. The owner wanted no arrows on any of these cards.
- **Head to head without an opponent shows the list of teams and nothing else.** The button "The other team is not in the data" and its sentence are gone; the owner wanted them out.
- **"Past meetings" is one card in both apps** (`components/history/meeting-card.tsx`, the same file): the date, the score, a square for each map and a picture. What differs is in `components/history/meeting-parts.tsx`: the picture (the first map they played) and the tooltip of a square. The list under a chosen cast on Utility keeps its rows (`MatchRow`).
- **The habits of two teams have the colours of the habit board** ("Habits" in `components/matchup/matchup-sections.tsx`): a colour for each habit, and the other team in grey. A paler bar already means few cases.

Rows of the table below that changed their type after the owner's OK:

- The six rules changed most rows that say "bar against the league": the page draws that bar already, so the tooltip is the sample as a label.
- A row that says "Info" with a picture has no picture where the same one stands under the pointer. A name of an icon is a label, without its icon.
- A row with "4 values" or "5 values" is now one value with its sample. The other values are neighbours on the page, and each has its own tooltip.
- Wherever the plan said two bars, one for the team and one for the league, it is one bar with the league line. Leads with a sign and clock times have numbers only.
- A ring has two to four parts. With more parts it is one cut bar. No page of this app needs a ring or a cut bar any more; both stay in the kit, because the sibling app draws one.
- Notes behind a title or a word stay popovers (`Hint`), because they are longer than a tooltip. They open under the mouse, on focus and on a tap; their surface is new.
- Six labels of the report editor are small cards of two lines, because a label holds one line.
- `components/teams/team-counts.tsx`: "Maps" and "Series" on the two icons. How often two teams have met is the tooltip of the tile on the page that chooses the opponent.
- `matchup/difference-map.tsx` was missing in the table and is in it now.
- `operator/gun-map.tsx` has two different tooltips and two rows.
- `economy/buy-style.tsx`: the arrows for the best and the worst row and their line in the tooltip are gone. The owner did not want them.
- `players/players-fights.tsx`, "Agents by map": the agent and the site. Wins, kills and deaths of a player on one map left the card; the page shows them when that map is chosen at the top.
- `economy/money-block.tsx`: the note of "Money by round" says whether the gap to the league is clear, and no longer how large it is. The line over the graph shows both amounts.
- The Maps page and the veto on Head to head came with #215 after the table was written; they use the same parts.

## Known problems

- On a card or a row that is one link, a tap follows the link. Holding for 350 ms opens the tooltip of the part under the finger (`touch` in `lib/app/tip-events.ts`). Nobody tells a visitor that, so what matters has to stand on the page.
- The bubble on a map cannot be pointed at (`components/map/map-tip.tsx`). Its marks take the keyboard focus, and the arrow keys go from one to the next. Where a list stands beside the map (`quiet`), the bubble opens on narrow screens only.
- On a tall picture tile the card stands about 70 px above the mouse, and on the way to it the mouse crosses other parts of the tile, whose tooltip then takes its place (`REACH` in `lib/app/tip-place.ts`). On graphs, rows and icons the way straight up leads onto the card.
- An open tooltip follows a change of its text (`watch` in `lib/app/tip-events.ts`). If only its picture changes, it keeps the old picture until it opens again.
- An icon inside something bigger that has a tooltip opens its own name when the pointer is on it. The bigger tooltip wins only when it, or the text beside the icon, says that name already (`innermost` in `lib/app/tip-target.ts`; the card of an icon has `quiet: true` for that). No prop switches the tooltip of an icon off.
- `docs/design.md` lists the shared parts of both apps. `TimeDots` and `GapList` are drawn by the sibling app only, so `/design` of this app leaves them out as samples (`components/design/game-lists.ts`).
- The words of the two icons on a team card, "Maps" and "Series", open under the mouse and under a finger that holds, not by keyboard: the card is one link and so one stop. A screen reader hears both counts with their words.
- Two notes (`Hint`) can be open at once, one by the focus and one under the mouse. It is the same on `main`.
- Touch was checked with the touch mode of Chrome, not on a real phone, and the words for screen readers in the page, not with a real screen reader.
- Which half of a cell with two numbers answers the pointer was checked in a browser only. The unit tests run in jsdom, which has no layout.
- In a very low window (640 by 400) a card can cover the thing that has the focus, where no side of it has room: the column "Mollies, slows" on Head to head with larger text. Escape closes it.
- Ten browser tests fail here and on `main`. Eight are the check "a percent needs its sample" (`e2e/smoke.ts`): in the full run it found 49 percents, on `main` 64, and none that `main` did not have. `e2e/accuracy.spec.ts` and `e2e/forecast.spec.ts` wait for a count written as "2 of 9"; the pages write "2/9" now.

Texts on the pages that look wrong and were so before this work. They are not tooltips, so they are as they were:

- `components/veto/veto-answer.tsx`, `components/veto/veto-sections.tsx` and the maps card of `components/dash/widgets.tsx`: "Out of the series where the map was in the veto". The number is out of every series with a recorded veto.
- The word of a `Hint` (`components/players/player-card.tsx`, `components/economy/buy-card.tsx`) has no sign that there is a note behind it.

## Popover candidates

A tooltip holds nothing to click. These spots want a link or a button and stay `Hint` popovers:

Notes today (`Hint` in `components/shared/hint.tsx`). A link can go into their text, but first `onBlur` there has to let the focus move into the note: today the note closes as soon as its word loses the focus. No text holds a link yet.

- `components/shared/layout.tsx`, `TitleTip`: the note behind the title of a block.
- `components/economy/buy-card.tsx` and `components/players/player-card.tsx`: what a buy costs, and why a play style fits.

Plain tooltips today (`tipOn`). The thing itself would become a link:

- `components/economy/round-by-round.tsx`: the mark of a round could open that round on the match page. The card around it already opens the map. The address of the match page has no field for a round yet (`links.match` in `hooks/use-links.ts`).
- `components/history/meeting-card.tsx`: the square of a map could open that map on the match page. The card around it already opens the match.

## Better with new data

What a tooltip could also say. Most of it needs a new request, a new picture or a new field in an answer, so it is not built:

- `components/dash/last-matches.tsx`: the card of a past match could show the score of each map. This one needs nothing new: the page has it already (`HistorySeries.games`). It is a choice about how much that card should hold.
- `components/page-head/team-kpis.tsx`: the numbers at the top of a page have no league number to stand beside them, because the answer does not carry one.
- Players, `components/players/player-card.tsx`: the league's share for KAST, headshots and first kills.
- Economy, `components/economy/round-by-round.tsx`: the league's share for each round. The answer has only the rounds of the team.
- Utility, `components/utility/utility-tiles.tsx`: how often each player casts one ability, and the name of the busiest spot.
- Maps, `components/veto/map-rates.tsx`: in how many series a map was in the pool.

## Commands

From `frontend/`:

| What | Command |
| -- | -- |
| Install | `npm ci` |
| Type-check and build | `npm run build` |
| Lint | `npm run lint` |
| Format check | `npm run format:check` |
| Tests | `npm test` |
| Dev server | `npm run dev -- --port 5174` |
| Browser tests | `npm run e2e` (needs a running app; `E2E_BASE_URL` and `CHROME` say where) |

A push runs the frontend tests, and the Python tests only when something in `backend/`, `contract/` or the Python lock files changed (`prek.toml`). Before this branch it ran them every time; the CI still does.

The app needs no gitignored env file, so there is no `.worktreeinclude`. Agents worked in `.claude/worktrees/`, which git ignores.

## The table: every tooltip before the work

Line numbers are those of the branch point on `main` (ad5c0cdf). Paths are under `frontend/src/`.

### Shared parts, the same file in both apps

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/app/display-menu.tsx:76` | Name of the look option | name, icon | Label | done |
| `components/app/sidebar-context.tsx:104` | "Change the opponent: NRG", or "Choose the next opponent" | name of the opponent | Label | done |
| `components/app/theme-toggle.tsx:10` | "Switch to light theme" | theme | Label | done |
| `components/app/winter/figures.tsx:70` | Name of what the snowman wears | name | Label | done |
| `components/dash/last-matches.tsx:59` | "6/10 series" | wins, series, order of the last results | Label: the ten results already stand under it | done |
| `components/dash/last-matches.tsx:100` | Opponent, "Won: 2:1" | opponent, badge, score, day | Info: team badge, score | done |
| `components/filters/select.tsx:75` | Why a filter is off, or its hint | text | Label | done |
| `components/page-head/head-art.tsx:49` | Map or champion with its record | picture, wins, share | Info: picture, record | done |
| `components/page-head/head-kpis.tsx:24` | Share, cases, gap to the league | share, league | Chart: bar against the league | done |
| `components/report/board.tsx:282` | "x: the count on the tile it was copied from" | badge | Label | done |
| `components/report/kept.tsx:63` | "Data text: ..." | text | Label | done |
| `components/report/kept.tsx:152` | "Drag to move or copy it, press to move it one place earlier" | none | Label | done |
| `components/report/map-drop.tsx:81` | "Drag it, or use the arrow keys; Delete removes it" | none | Label | done |
| `components/report/panel-parts.tsx:130, 141` | "Undo (Ctrl+Z)", "Redo (Ctrl+Shift+Z)" | none | Label with a key mark | done |
| `components/report/panel.tsx:65` | Name of the entry | name | Label | done |
| `components/report/section-frame.tsx:74, 88, 99, 110` | Drag, copy, back to the data, delete | title | Label | done |
| `components/report/sheet-theme.tsx:47` | Name of the accent | name, colour | Label with a colour dot | done |
| `components/shared/bars.tsx:170, 269` | Name, cases, gap to the league (or two teams) | share, league, icon | Chart: bar against the league; two bars for PairBars | done |
| `components/shared/bento.tsx:211, 221` | "Whole row", "Smaller", "Drag to move" | none | Label | done |
| `components/shared/call-cards.tsx:156` | "12/20 rounds" | share, league | Chart: bar against the league | done |
| `components/shared/columns.tsx:85, 92` | Step text from the page | parts with value and colour | Passes on the card of a step: its parts as a ring or a cut bar | done |
| `components/shared/date-text.tsx:9` | Full date | date | Label | done |
| `components/shared/gap-chart.tsx:126` | Step text from the page | all steps with gaps | Passes on the card of a step: the amounts behind the gap | done |
| `components/shared/gap-list.tsx:68` | Value, gap to the league, sample | value, league, icon | Rows: own, league, gap; a bar only for amounts | done |
| `components/shared/heat-cell.tsx:33, 43` | Row and column, cases | share | Chart: one bar | done |
| `components/shared/hero.tsx:144` | Text of a headline number | share or value, league, sample | Chart when it is a share, else Info without a picture | done |
| `components/shared/hero.tsx:286, 290` | "12/20 rounds" | share | Label | done |
| `components/shared/holds-up.tsx:41` | Test result in words | result, ours, guess, sample | Chart: our score beside a guess, one line of words | done |
| `components/shared/icon-shares.tsx:29` | Name, cases, league | icon, share, league | Info: icon, share, league | done |
| `components/shared/layout.tsx:19` | What a block says and how it counts | lead and sub texts | Note, new surface. Too long for a tooltip, so it stays a popover | done |
| `components/shared/league.tsx:15` | "League" | none | Label | done |
| `components/shared/legend.tsx:29` | What the mark means | name, colour | Label with its colour mark | done |
| `components/shared/photo-tile.tsx:77, 86` | Text from the page | picture, share | Info: rows only, the tile already shows the picture | done |
| `components/shared/photo-tile.tsx:56` | "12/20" | share | Label | done |
| `components/shared/pick-tiles.tsx:60` | Text from the page | picture, share | Info: rows only | done |
| `components/shared/player-flag.tsx:33` | Country name | flag | Label with the flag | done |
| `components/shared/plots.tsx:67` | Text from the page (Plot) | values with colours, picture | Chart: bars, one row for each value | done |
| `components/shared/plots.tsx:153, 351` | Name, two shares or a part of a whole (Mirror, SplitRing) | shares, colours | Chart: two bars; a ring for SplitRing | done |
| `components/shared/plots.tsx:289, 297` | Share, league (Ring) | share, league | Chart: bar against the league | done |
| `components/shared/row.tsx:168, 187` | Passes on the text of a row | from the page | Carrier, no text of its own | done |
| `components/shared/share.tsx:10` | "12/20 rounds" behind a percent | share | Label | done |
| `components/shared/share.tsx:70` | "12/20 rounds" | share | Label | done |
| `components/shared/stack.tsx:25` | Text of a part | all parts, colours | Passes on the card of a part: a ring or a cut bar, this part marked | done |
| `components/shared/stat.tsx:110` | Share, cases, league, hint | share, league | Chart: bar against the league | done |
| `components/shared/time-dots.tsx:99` | Time of a dot | seconds, league | Info: rows with clock times | done |
| `components/teams/team-counts.tsx:10` | "24 maps, 10 series" | counts | Label | done |
| `components/map/map-tip.tsx:29` | Frame of the bubble on a map | from the page | Carrier, no text of its own: gets the look of the new card | done |

### Only in Vantage

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/dash/widgets.tsx:133` | Player: kills, deaths, assists a map | agent icon, three averages, maps | Info: agent icon, 3 values | done |
| `components/dash/widgets.tsx:203, 237` | Rifle rounds, or rounds and maps won on a map | share, second gun, map shares | Chart: two bars | done |
| `components/economy/buy-card.tsx:11` | What a buy costs | text, gun picture | Note, new surface | done |
| `components/economy/buy-style.tsx:65` | Same | text, gun picture | Note, new surface | done |
| `components/economy/buy-vs.tsx:44, 74` | Same | text, gun picture | Note, new surface | done |
| `components/economy/economy-answer.tsx:38` | Side, rounds, gap to the league | share, league, side | Chart: bar against the league | done |
| `components/economy/money-data.ts:31` | Round, credits, gap to the league, maps | both lines, 24 rounds | Chart: line of both amounts over the rounds, this one marked | done |
| `components/economy/round-by-round.tsx:41` | "Round 4: won" | all rounds of the map, winner | Label: the rounds already stand there | done |
| `components/economy/round-by-round.tsx:77` | "Against Fnatic" | badge, name | Info: badge, name, date | done |
| `components/economy/round-by-round.tsx:138` | Round, maps won | share for each round | Chart: bar with its maps | done |
| `components/habits/habit-board.tsx:64` | "This team", gap to the league | share, league | Chart: bar against the league | done |
| `components/habits/spike.tsx:129, 186` | Planter with share; map with plants, sites, wins | agent icon, shares by site, league | Info for a planter; Chart for a map: ring of the sites, wins in the rows | done |
| `components/map/heat-map.tsx:54` | Place, count | place, count, total | Info without a picture | done |
| `components/match/parts.tsx:91` | First kills on a map | share | Chart: one bar | done |
| `components/match/players.tsx:35` | Player on agent, K, D, A, damage, rounds | agent icon, 5 values | Info: agent icon, 4 values | done |
| `components/match/round-strip.tsx:84` | Round, result, score, chance | end mark, score, chance for each round | Chart: line of their chance over the rounds, this one marked | done |
| `components/match/round-strip.tsx:131` | Team name | badge | Label | done |
| `components/match/used-most.tsx:29` | Ability, casts, caster, rounds | ability icon, casts, share | Info: ability icon, 3 values | done |
| `components/matchup/duels.tsx:93` | "a against b", kills | both players, two shares | Chart: two bars | done |
| `components/matchup/matchup-data.tsx:37` | What clears it: ability list | ability icons, casts | Info: row for each ability with its icon | done |
| `components/operator/gun-map.tsx:86` | Share of gun kills, best player | gun picture, share, player | Chart: bar, the player as a row | done |
| `components/operator/gun-map.tsx:150` | Rounds with the gun, league | gun picture, share, league | Chart: bar against the league | done |
| `components/operator/operator-data.tsx:44` | Share, league | share, league | Chart: bar against the league | done |
| `components/operator/operator-extras.tsx:48` | Buy tier by side, league, won | two sides, league, won | Chart: attack and defence bars, league, won | done |
| `components/operator/operator-extras.tsx:83` | Who had the gun last | agent art, maps | Info: agent icon, maps | done |
| `components/operator/operator-sections.tsx:157` | Agent, rounds held | agent art, share | Info: agent icon, share | done |
| `components/players/big-rounds.tsx:53` | Player, key round, share | share | Chart: one bar | done |
| `components/players/player-card.tsx:70` | Agent: maps played and won | agent icon, two shares | Info: agent icon, 2 values | done |
| `components/players/player-card.tsx:98, 110, 115` | K/D, ADR, KAST with meaning | kills, deaths, assists, share | Info for K/D and ADR; Chart: one bar for KAST | done |
| `components/players/player-card.tsx:127` | Why a play style fits | text | Note, new surface | done |
| `components/players/player-card.tsx:174` | Gun, rounds | gun picture, share | Info: gun picture, share | done |
| `components/players/player-tables.tsx:27, 77, 87, 115` | K/D by side, by map, plays alone; column hint | side mark, map picture, values | Info: map picture or side mark; Label for the column | done |
| `components/players/players-fights.tsx:38, 51, 259` | Percent with cases; averages; maps played | share, totals | Chart: one bar for a percent; Info for averages | done |
| `components/players/players-fights.tsx:76, 83, 91, 99, 107, 115, 123, 131` | What a column means (8 texts) | text | Label | done |
| `components/players/players-fights.tsx:38, 51, 279` | Agent on a map: played, won, kills, deaths, place | agent icon, 5 values | Info: agent icon, 4 values | done |
| `components/players/trade-grid.tsx:35` | Two trade shares | two shares | Chart: two bars | done |
| `components/shared/agent-icon.tsx:15` | Agent name | agent and role icon | Info: agent icon, name, role | done |
| `components/shared/icons.tsx:49, 88, 196` | Ability, role or gun name | icon | Label with its icon | done |
| `components/shared/map-image.tsx:23` | Map name | map picture | Label | done |
| `components/shared/pair-table.tsx:81` | Passes on the text of a pair | from the page | Carrier, no text of its own | done |
| `components/teams/team-shares.tsx:28` | Team, "Won 3/5 maps" | badge, share | Info: badge, share | done |
| `components/utility/usage.tsx:124, 181` | Uses a map; kind with count | kind colour, count, maps | Info: colour mark, 2 values | done |
| `components/utility/usage.tsx:217` | Player: uses a map by kind | 8 kinds with colours | Chart: one bar cut into the kinds | done |
| `components/utility/utility-extra.tsx:113` | Row and time span, rounds | share | Chart: one bar | done |
| `components/utility/utility-extra.tsx:151` | Combo, rounds | ability icons, share | Info: ability icons, share | done |
| `components/utility/utility-sections.tsx:110, 122` | Rounds there, league; casts timed | share, league | Chart: bar against the league; Label for the time | done |
| `components/utility/utility-tiles.tsx:51` | Ability: rounds, casts, buy phase | ability icon, shares | Info: ability icon, 3 values | done |
| `components/veto/map-rates.tsx:51` | Map: banned, first, later, picked, decider | map picture, 5 shares | Chart: ring of banned, picked and decider, the rest unlit | done |
| `components/veto/veto-steps.tsx:40` | Sentence of a veto step | map picture, team, action | Info: map picture, team | done |
| `hooks/use-head-art.ts:57, 70` | Map record or agent of a player | picture, share | Info: picture, record | done |
| `components/map/map-overlay.tsx:18` | Place on the map, percent and count, side, "Press to pin" | agent and ability icon, share, side | Info: agent or ability icon, share, side | done |
| `components/matchup/difference-map.tsx:36` | Both teams at a place of the map | names, two shares | Chart: two bars | done |
