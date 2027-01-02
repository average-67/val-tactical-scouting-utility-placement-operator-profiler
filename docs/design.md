# Design system

Every colour, font, size, space, corner, shadow and motion comes from a token in `frontend/src/styles/index.css` (motion in `motion.css`). The page `/design` of the running app shows them, and under them every part the pages are built from.

Direction: calm and analytical, cool and neutral. The retro side comes from pixel ornaments, never from fonts. Dark and light are one app: the same parts, sizes and accent, only other colours. Lookout, the sister app, shares the whole system; the colours, the sign and the art are each app's own.

## The kit

- Pages use only the parts on `/design`. A new part goes there first, with its state for few cases, for none and while loading.
- One bar for every share: `ShareBar`, from zero. `BarList`, `PairBars`, `PhotoTile` and `IconShares` are built on it. A card with one number has the five squares of `Squares` instead.
- `tests/design-kit.test.ts` fails when a page draws its own table or bar, or uses a shared part that `/design` does not show.

## Colour

One ladder of twelve greys (`--ink-1` to `--ink-12`), red for the accent and attack, ice-blue for defence. The accent marks what matters: bars, buttons and the chosen thing. The light theme is the paper of the report: pale cool paper, near-black text, and the accents dark enough to read on it. Components use the names below, never a hex value.

| Role (token) | Dark | Light | Use |
| -- | -- | -- | -- |
| `background` | `#000000` | `#e7eaed` | the page |
| `card` | `#0b0b0d` | `#f2f4f6` | cards, the header |
| `raised` | `#151518` | `#e7eaee` | chips, popovers, inputs |
| `secondary` | `#262a31` | `#dadee3` | the chosen part of a segment |
| `border` | `#2e333b` | `#cbd0d7` | 1 px lines |
| `line-strong` | `#3a3f48` | `#afb6bf` | hovered or strong lines |
| `foreground` | `#eef0f3` | `#11161c` | text |
| `muted-foreground` | `#b4bac2` | `#343e4c` | secondary text |
| `faint` | `#868e99` | `#475160` | labels, hints |
| `brand` | `#ff5a66` | `#a82636` | accent, selected |
| `accent-text` | `#ff5a66` | `#871a28` | text in the accent colour |
| `side-1` | `#ff5a66` | `#a82636` | attack |
| `side-2` | `#7fc8d6` | `#155f6d` | defence |
| `chart-1` | `#ff5a66` | `#a82636` | first series |
| `chart-2` | `#7fc8d6` | `#186573` | second series |
| `chart-3` | `#c7303f` | `#cf5a67` | third series |
| `chart-5` | `#868e99` | `#475160` | the rest, the dots of the league |
| `positive` | `#5bd68a` | `#17583a` | win |
| `negative` | `#f59896` | `#8f2819` | loss |
| `track` | `#262a31` | `#d0d5db` | the empty part of a bar |
| `ring` | `#7fc8d6` | `#186573` | keyboard focus |
| `hard` | `#000000` | `#cbd0d7` | the pixel shadow |

The pictures of the calls (`.stage`) keep the darkest floor in both themes. Everything else follows the theme: a picture fades into the colour of its tile.

- Red means the accent or attack, ice-blue means defence, and neither means anything else.
- Chart series go in order `chart-1` to `chart-5`, each with its name.
- A kind of utility keeps its colour and its place: smokes, flashes, mollies and slows, recon, placeables, walls, ultimates, other. Each reads at 3:1 on `card`, and two neighbours stay apart for colour-blind eyes too: check both when one changes.
- A team badge without a logo takes the team's own colour, else one of `badge-1` to `badge-10`.
- `positive` and `negative` mean won and lost, or better and worse than the league. Nothing else takes them.
- Text aims at WCAG AA contrast: 4.5:1, or 3:1 from 18 px up.

### Tones

One subject has one colour on every page (`lib/game/tones.ts`). A tone colours the mark of a tile and a faint wash in its corner. It never says good or bad, and it never replaces a word. Every tone passes 4.5:1 on a tile.

| Tone | Dark | Light | Marks |
| -- | -- | -- | -- |
| gold | `#f0c95c` | `#7a5600` | flash, credits |
| orange | `#ff9f4d` | `#a04208` | crosshair, spike |
| pink | `#ff7ab8` | `#b0226b` | ban, skull |
| violet | `#b195ff` | `#6a3fc4` | scope, smoke |
| blue | `#74aaff` | `#1f5fc0` | shield |
| cyan | `#4fd8e8` | `#07677a` | pin, scissors |
| green | `#62db90` | `#1a6b3c` | clock |

## Type

Two fonts: JetBrains Mono for headings, labels and numbers, Inter for sentences. No Riot font. Numbers are tabular.

| Token | Size | Use |
| -- | -- | -- |
| `text-mark` | 12 px | a name or number on a map, the league beside a number |
| `text-caption`, `text-label` | 13 px | labels, the `x/n` sample size |
| `text-body` | 14 px | sentences |
| `text-section` | 16 px | titles of tiles inside a card |
| `text-lg` | 18 px | card titles |
| `text-kpi-sm` | 20 px | a number in a small tile, and every headline number under 8 cases |
| `text-kpi` | 28 px | one headline number |
| `text-page` | 35 px | the title of a page, on every page and width |
| `text-answer` | 44 px | the answer in a `Hero` |

The bigger the type, the tighter it is set: letter spacing is -4% on the page title, -2% on card titles, none on sentences. The page title carries a hard pixel shadow, 3 px down and right, without blur.

## Space, corners, borders

- Space on a 4 px grid: 4, 8, 12, 16, 24, 32. The space between blocks and inside cards is `--g`: 16 px on a phone, 24 px from 1024 px, 32 px from 1440 px. Tiles in one row end at the same height.
- Corners: 12 px on cards, 8 px on chips, inputs and buttons, 6 px and 4 px on small marks. Round only for avatars, dots and bars.
- Borders are 1 px in `border`.
- On a monitor larger than Full HD the whole page grows with it: 2560 by 1440 and 4K show the same layout as Full HD, only larger. So sizes are written in rem, and `px` here means the size up to Full HD. Only thin lines, shadows and breakpoints stay in px. In rem, sizes also follow the text size a reader sets in the browser. Code that computes or measures a size uses `lib/app/grow.ts`.

Layers read as tiles of hardware: a rim of light on top, a bevel at the bottom edge, a soft drop under.

| Token | Drop | Use |
| -- | -- | -- |
| `shadow-1` (`--shadow-hard`) | small | cards |
| `shadow-2` (`--shadow-float`) | medium | popovers, a lifted card |
| `shadow-3` | large | dialogs |

## Hover and chosen

- Every control answers the pointer the same way: its border turns `brand` and it fills with `accent-tint`. Chosen looks the same, held.
- The one main action of a page is a solid `primary` button.
- A press answers at once: the control shrinks a little while held. Nothing bounces.
- Toolbars are 32 px high, and every control in them has the card colour behind it.
- Every filter is the same button: its name, what is picked ("All" when nothing is), and a cross to take it out. The order is the same on every page. On a phone one button opens them all in a sheet.
- An open switch (`Seg`) changes the view, never which maps count.

## What can be clicked

A coach sees what opens something before pointing at it. Each kind of thing has one sign, and a static thing never has it.

| Thing | Sign | Part |
| -- | -- | -- |
| A name or a word that opens a page, the big name of a `Hero` too | a line under it, 1 px, 3 px below the text | `GoLink` |
| A picture with no name beside it | a thin frame, 1 px away from it | `GoPicture` |
| A card or a tile that opens a page | a chevron after its title | `GoLink whole` with `GoSign` |
| A row, column or tile of a graph that opens a page | its name has the line, the whole row is the link | `link` on the item |
| A button, a switch, a filter, a row or a tile one chooses from, a team on the team list too | a box: a border or a fill | `Button`, `Seg`, `.press`, `TeamList` |
| A team in the sidebar, a click chooses another one | a cross at its right end: on hover, on focus, always on a touch screen | `SideTeam` |
| A table row or a match that opens a page | a chevron at its right end | `MatchRow`, `GoSign` |
| A word with a short note | no sign of its own yet | `Hint` |
| A card with a note on how to read it | the note opens from the title | `Block` |

- Whatever opens a page is a real link: the keyboard, the middle click and "open in new tab" work.
- The same thing opens the same page everywhere: a map opens Maps, an agent or a player Players, a gun Weapons, an ability Utility, a team its Start, a match the page of the match. The addresses come from `useLinks()`.
- What is chosen is in the address, see [frontend.md](frontend.md#the-address-is-the-state). When it is not in the data, the page says so and shows no other thing in its place.
- In one row a thing is a link once: its name, or its picture when there is no name.
- A flag sits on the corner of a round player picture of 24 px or more. A team has it before its country, not on the logo. A player with no picture has it before the name. A sentence has no flag.
- No page of its own, so plain text: a league, an event, a country, a place on a map, a round, a gun class, a buy, a role.

## Maps

- Agent, ability, weapon and map images come from Riot's public VALORANT catalog only. Riot's legal notice stays in the app.
- One floor (`MapFloor`): Riot's minimap image as pixels, darker than in the game, inverted on the light paper of the report.
- The names of places lie over whatever is drawn, as the game has them: "A Main", "Mid Doors". A name keeps clear of marks and other names, or is left out. The letter of a site is never left out. A small map shows the letters only.
- No mark covers another: the strongest keeps its exact place, each next one takes the nearest free place. Sizes differ only a little, so the numbers are in the tooltip and in the list beside the map.
- A mark is the face of the agent with what they use: the symbol of the ability (`CastIcon`) or the gun (`GunFace`), never a gun alone. Under a map with casts, `CastLegend` says what its lines and shapes mean.
- Where players stand, cast and hit is a heatmap, with the faces of its top places (`heatFaces`). One sentence over the map says what is drawn.
- The bar under a map zooms it: the whole map, each site and both spawns, then − and +. It is part of the map (`ZoomBar`), never a filter above it. A wheel with Ctrl, two fingers and a drag work too.
- What a mark reaches is one drawing for guns and utility (`ReachLayer`): light is all it can reach, solid is the part it does, dashed is an estimate.
- The list beside a map (`PlaceList`) has the same rows in the same order; point at one to find the other.
- Icons, faces and logos come in nine sizes: 16, 20, 24, 32, 40, 48, 64, 72 and 96 px. A test checks them.
- A picture has at least twice the pixels of the size it is drawn at. One large picture per screen, apart from the `CallCards` on Start.
- A heatmap is a dot matrix (`HeatLayer`): 64 by 64 squares in six steps, `heat-1` to `heat-6`. A bigger, brighter square is a bigger number, and between two steps the squares mix (ordered dithering). No blur, no smooth gradient, no 3D view. Its legend shows the six squares.
- A map is a pixel picture in grey (`PixelPicture`) on the floor of its theme (`.floor`): near black in the dark one, pale in the light one. The data is the strongest thing on it. In the light theme the heat goes from pale to dark.
- A mark on a map is a plain glyph of 1 rem with its number on a plate under it, the same size as the turrets and camps.
- A chart is clean: a solid bar on a round track (`bar-track`, `styles/pictures.css`), a solid column, a line. No dots, no halftone inside it.
- A picture fades into its tile (`fade-r`, `fade-d`, `fade-u`), and `shade-d` darkens its foot, so that text on it is easy to read. Only the page head and the cover of the report end in scattered squares (`scatter-r`).

## Pages

- Every page opens the same way: the page head, equally high everywhere, with its title, the filters, then the answer on a wide tile (`Hero`): one name, one plain sentence, up to three numbers with their counts. Two small tiles stand beside it, then the details, which do not repeat it.
- Under the head every page is a grid of twelve columns (`Bento`, `Tile`): two tiles a row below 1280 px, one on a phone. A coach can drag a tile to another place or give it the whole row, and the page remembers it. When a tile has nothing to show, the one beside it takes the whole row.
- One question, one page: a widget stands on the page named after its subject, and another page links to it. A view or a column with nothing in it is left out, and no tile stands alone in a row.
- A widget always fits the window under the filter bar, and a browser test checks it. A map takes its size from `--map`: at most 34 rem, and less in a low window. The list beside it stands in two columns (`map-pair`).
- Every card is a `Block` and reads in one order: a mark, the question, the controls, the legend, the picture. How to read it is a note behind the title.
- One fact has one home. Two blocks that count the same thing become one.
- The replay (`components/map/map-player.tsx`) is the same in both apps: the map between one column per team, a time bar with a row of marks per team, and a kill feed in pictures. What is not in the data, such as how long a ward or an ability lasted, is a plain picture for a fixed time. A kill is a skull in the colour of the side that died, fading with age. In League a broken building stays as a ruin and a taken crab or pit shows who took it.
- A headline names the team it speaks about. "They" is the scouted team, never the opponent.
- No bare totals: a page says how often, or how many a map, never how many in a whole season.
- The pages with something to do (the map veto and Beat the forecast) show the choice first and the numbers around it. They are practice for a coach: no points, streaks or sounds.
- The report is built from the same cards and tiles as the pages. Its sheet is dark like the app and prints on light paper, until a coach picks a paper. The printed report has a dark and a light paper, and one page fits one A4 page.
- The report opens with three keys (`Keys`), each a picture, one verb, one name and one number, and under it the next step. Start shows the same three (`KeyTiles`). Then comes what the game is decided by, the map veto: one tile a map, the likely steps in order first, then what they want and avoid. Agent pools follow, then one card for each map with their utility setups and where the Operator stands. It ends with empty lines for our own plan. "One page" holds the keys, the veto and the pools.

## Numbers

- One format, from `lib/stats/shapes.ts`: `47% (146/310)`, a comma in every number over 999, `<1%` for a share that rounds to zero but is not. On screen the count may move to the tooltip; the printed report keeps it.
- Few cases, under 8, look the same everywhere: the mark at half strength, the percent in grey, no verdict.
- A list to choose from leaves out what was seen in under 3% of the games. Where many are left out, one line under it counts them, and the tooltip names them. A zero in a fixed list, such as the maps or the kinds of buy, stays: it says something.
- The bar shows the team alone. The league's percent stands right after the team's, behind a trophy. Only `Squares` draws the average, on a bar of its own where it is the middle. A small tile with a picture keeps it in the tooltip.
- A row says what its number counts: "First kill in 12 of 20 rounds", not "They play slow".

## Widgets and graphs

One look per job, the same in both apps. The files are the same in the two repositories, so a change goes into both. A new card takes one of these. A different size is an option of the part, never a second look.

| Job | Part | Look |
| -- | -- | -- |
| The answer of a page | `Hero` | one name at 44 px, a sentence, up to three numbers on one height, the picture after the words |
| One more thing beside the answer | `PictureTile` | a small name, a title with a chevron, a number, its picture on the right half |
| A few things with a picture and one share | `PhotoTile` | the picture under a dark cover, the name, the number, a 4 px bar |
| Things to choose from | `PickTiles` | a picture, a name, a share, a 4 px bar at the bottom edge |
| A share of a total | `BarList`, in a tile or a table cell `ShareBar` | an 8 px bar on a scale from 0 to 100% |
| Two shares side by side | `PairBars` | two bars, `chart-1` over `chart-2`, both values at the right, in the colours of the legend on every page |
| Two shares that pull against each other | `Mirror` | bars from the middle to the left and to the right |
| The one share a card is about | `Squares` | an outlined card: the percent, the league average in words, five squares, one for every 20%, the last one filled in part, so 8% and 16% look different; under them a thin bar (`LineBar`) against the average, the line, and one word for it |
| Two to four such shares in a list | `SquareLines` | the name, the same five squares, the percent at the right in the accent |
| A few shares side by side, up to seven | `ShareColumns` | upright bars on dashed lines with round steps (`axisOf`), the percent over each, the counts under the name |
| How a main number moved | `TrendLine` | beside the number in the first tile, in its colour: a line, event by event; none when there are under three events of 8 cases |
| Counts of a few things, up to three each | `Plot` | thin upright bars with whole numbers over them |
| A gap to the league that is not a share, or a share in one list with such gaps | `GapList`, in a table cell `GapBar` | the league is the line in the middle, the bar goes right for more |
| A gap over steps in order | `GapChart` | a zero line for the league, a solid dot for the team and a bar from the line to it; `plain` without a league, `dense` in a narrow place |
| The parts of the one whole a card is about | `PartsBar` | the strip of `Stack`, and under it each part with its number and the league beside it |
| Parts of a whole in a row | `Stack` | a thin 8 px bar in parts, each number over its part |
| An amount per step | `Columns` | columns of 16 px at most, thin lines behind them, a total and a face or a badge under them |
| Moments on a clock | `TimeDots` | one line per row, 12 px dots, the league a grey dot, a thick line between the two |
| Who wins against whom | `PairTable` | two numbers in a cell with a "×" between them, the higher one filled in the colour of its team; the row and the column light up; two empty boxes where there is no data yet |
| Counts in a grid | `HeatCell` | a small count, one colour for each column, 40% of it at most |
| A few numbers beside each other | `Stat` | an outlined card: the label, a share, the league beside it, the same five squares |
| Pictures with a share | `IconShares` | a 40 px icon in a 72 px tile, a 4 px bar, the percent; its count is in the tooltip |
| Who has the most, in a table | `Dashes` | ten dashes under the number, a colour for each column |
| A call that held up | `CallCards` | a picture, a title with a chevron, a number with the league beside it, a 4 px bar where every card is a share |
| A past match | `MatchRow` | the badge, the other team, the date, the score in the colour of the result, a chevron |
| A meeting of the two teams | `MeetingCard` | the date, the score in the colour of the result, a square for each map, a picture, a chevron |
| Who used it, and with what | `CastIcon`, `GunFace` | the face of the agent, with the ability at its corner or the gun under it |
| A task of a few steps, and its answer | `StepMarks`, `Outcome` | a mark for each step, then what was taken in large letters and what each side had said |
| The names of the marks | `Legend`, on a map `HeatLegend` | always above the graph |
| A long list | `useTop` | "Show all" with the number under it |

One colour, one meaning: `chart-1` is the scouted team or the first of two parts, `chart-2` the other one, `chart-5` the rest.

## Tooltips

- What opens on hover says so: a title or label with a note ends with an "i" in a circle (`Hint` adds it). A word or a number with a tooltip has no line under it, only the help cursor.
- One layer (`TipLayer`) draws every tooltip. An element gets one with `tipOn(tip)`, or by a `Tip` around it. No `data-tip` by hand and no native `title`: a test fails on both. A `Hint` is a note and may hold a link; a tooltip never holds anything to click.
- Three kinds. A **label** is one line. An **info** card is for something with an identity: its name and two to four values. A **chart** card is for a number with a history or parts: the value and one small chart. The cards are made in `lib/stats/tip-cards.ts`.
- A tooltip says what the place does not say. Hand over the full card: the layer leaves out what already stands beside it, and opens nothing when nothing is left. A bar of your own drawing needs `data-bar=""`, so that the layer can see it.
- It speaks for the thing under the pointer, not for its neighbours. A cell with two numbers has a tooltip for each half, and needs the class `relative`.
- Nothing in a tooltip is larger than its title, 14 px. No brackets, and no sentence for a gap that two numbers already show.
- It opens after 300 ms under the mouse, at once on keyboard focus and on a tap, and on links and buttons while a finger holds for 350 ms. Escape closes it.
- When a card says more than the page, its element can take the keyboard focus. A table row is one stop, and its card holds the parts that a pointer reads one by one.
- Graphs are small HTML and SVG parts of our own. There is no chart library.

## Motion

- Durations: `--dur-fast` 120 ms for hover and colour, `--dur` 200 ms for chips, menus and bars, `--dur-slow` 400 ms for other entrances. One easing: `--ease`, an ease-out curve. Pixel effects step, they do not glide.
- Going to another page keeps the old one until the new one has its answers, then the new one slides over it complete, under the same page head. The screen is never empty in between. Bars, columns and lines then grow in once (`bar-fill`, `column`, `wipes`).
- On a first visit the cards fade in and rise once, within half a second. After a choice on the same page only what is different fades over, and nothing starts again.
- The old view stays until the new one has its answers. If that takes over 400 ms, the old figures fade.
- Nothing starts from scrolling: no parallax, no pinned sections.
- Movement uses `transform` and `opacity` only. Nothing loops, apart from the background, the sign and the `CallCards` on Start.
- Under `prefers-reduced-motion: reduce` everything is still.
- The background waves, and the snow from December to February, are decoration. They are slow, cover no text and take no focus, and each has a switch in the sidebar.
- Winter is falling squares that land and pile up on some cards (`LyingSnow`), and one scene on the edge of the footer: a tree, two snowmen and three penguins in natural colours, with scarves in the accent (the `--snow` tokens). The mouse brushes the snow away, column by column, and whoever stands there sinks with it; a press takes a snowball that can be thrown at the figures. New flakes fill what is missing (`Pile`, `snow-land.ts`). When the scene comes into view, one penguin slides on its belly and another puts the head on a snowman, once. A click plays it again.

## Sign

The mark is a pixel radar scope on a 32 × 32 grid (`ScopeMark`): a thin ring with four gaps, and inside it a V of two parallel stripes, with one contact above it. A sweep turns in the intro and when the pointer is on it. The favicon follows the browser's theme. The 67 logo is the credit of the team and stands on the About page only.

## Accessibility and phones

- Write the phone layout first, then widen it. Check at 320, 375, 768 and 1440 px.
- The page never scrolls sideways. A wide table scrolls inside its own box, with the first column in place, or turns into cards.
- A target is at least 44 px high for a finger and 24 px for a mouse. Marks on a map keep their own size.
- Anything shown on hover can also be reached by tap and by keyboard. What has the focus never lies under a bar that stays on top.
- Colour never stands alone: a word, a tag or a sign says the same.
- An icon without text has a label for screen readers.
- Inputs use text of 16 px or more, so iOS does not zoom in.

[Browser tests](../e2e/README.md) check every page at two sizes for overflow, for percentages without a sample and for serious accessibility faults.

## Speed

- Until its first rows are known, a page shows a skeleton in its own shape, so nothing jumps (layout shift under 0.1).
- The big picture is for the answer only, and loads first. Small tiles use a small version.
- Aim: the main content is painted within 2.5 s, with about 2 MB of pictures at most on a first visit.

## Decoration

Picture first. A card shows a picture, one verb or label, one name and one number. A large card is never empty: a `Hero` says one short finding under its name (`said`), or shows faces and a bar against a line (`Signature`, `AheadBar`), with a small trend beside each number. What only explains goes into the tooltip of the title (`why` in a key), and the line under a page title does too once a team is open.

No gradients as decoration, no glass or blur, no glow but one (see below), no purple accent, no sparkle icons. An icon earns its place: it replaces a word or helps to find one. Our own 9 by 9 pixel glyphs belong in blocks, never in the background. No logos, frames, fonts, icons or sounds of the game.

Pixels are an accent, not a texture. They live in four places: the page head, the heatmaps with their maps, the small glyphs, and the sign with its winter scene. Charts, tiles and pictures stay clean.

There is one micrographic, the code of the last games (`FormCode`), in the page head and on the cover of the report. What it says is true: no made-up codes, serial numbers or coordinates.

One glow for each page: the name in its answer (`stands-out`), in a tile with an accent border, or what to press next (`glows`). Nothing else glows, so the eye goes there first.

No team is chosen for the reader. The reader is led without being told so: no numbered steps, no tour, no card that is there only to explain. A team opens its Start page at once. Until an opponent is known, one more tile stands there, "Possible opponents" (`NextOpponent`): up to six likely teams, the planned matches first, then the teams of the same league they met most (`likelyOpponents`), each with its reason. The same list opens from "No opponent set" in the menu on every page, and the reader stays on that page. A page that needs two teams shows the same tile above all the teams.

Every tab has the same frame: the answer (8 of 12 columns) with two picture tiles beside it (4), then blocks. Start: the answer (6), the plan or the possible opponents (3), the last matches (3). A tab whose list is the answer's other half has one tall tile instead of the two. Both apps follow it.

Below the frame, Start shows what a coach asks first, in this order: where they place their utility and where the Operator stands by time in the round, each on a map, then the habits that held up, then the map veto. Both cards show the same map, named in their titles and in a "Map" choice above each: the planned one when at least 100 of its rounds are recorded, or the one with the most. A choice changes both. Where the team hardly uses the Operator, its card says so and offers the maps where they do. Numbers without a picture of their own stay on their tabs.

The colour-blind setting changes every colour with a meaning to blue against orange: the accent, wins and losses, sides, charts and glyphs.

## Words in the app

- Plain and short: active voice, concrete nouns, no sales language. Sentence case.
- Commas, colons or a new sentence instead of dashes.
- Say the thing directly, not "not X, but Y". No summary line at the end.
- An empty or failed state says what happened and what to do next.
