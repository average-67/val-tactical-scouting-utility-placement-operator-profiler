# Decisions

What we chose and why, as it stands today. Test numbers are in [features.md](features.md) and [evaluation.md](evaluation.md); older versions are in the git history.

## One PostgreSQL database

Until 2026-12-30 every answer was computed on a laptop, written into a DuckDB file and uploaded by hand. A new metric meant a full export of 80 minutes, and new matches waited for a person. Now the matches are in PostgreSQL, a nightly job adds what changed, and the API counts from them.

- **Tables hold what GRID sends, once; what we count is a view.** So two pages cannot show two numbers for the same thing, and a new metric needs no new load.
- **Each app has its own database and user** on one server. Nothing is shared, so one app cannot break the other.
- **The API keeps what it read.** One team's answers take 2 to 100 ms the first time and 3 ms after. It reads everything once per load, in about 30 seconds, before it takes visitors.
- **No Redis, no queue, no second store.** One API process holds the answers in memory; a new load drops them.
- We compared old and new answers team by team. The differences are maps the old way had wrong and places on a map, which now have their exact position in time.

## Caddy in front of the pages

The built React app is plain files. Caddy serves them compressed, sends unknown addresses to the app and passes `/api` on, so the browser sees one address and the API stays private. It is one 20-line file; the usual alternative, nginx, needs more for the same.

## What may be shown

The GRID licence forbids sharing the data (3(a)) and allows results, statistics and charts in a demo (4(b)). The organizers confirmed that single-match counts and match history are fine. So a single game may be shown; GRID files, raw events and GRID IDs may not.

- Teams are slugs and players are public handles. GRID IDs stay in one schema the API does not read.
- Map answers count places on a grid of at most 20 by 20.
- No endpoint gives events or positions in bulk.

## Small samples

Every number shows its rounds or maps. Under 8 it is greyed and gets no verdict. Some calls need more: a counter needs 8 rounds, a usual pick 2 series, a spot habit 4 maps. Under that it is noise.

## The league beside a team

A league line beside a team's figure counts the games the team did not play, both sides. Its opponents' rows stay out too: their pistol rounds in those games are the team's own turned round. In a patch range the league is the teams that played on both its end patches, so it can hold fewer games than the patches have.

## The history filter

`/history` takes `how` (what the team did with the agent: played it, or held a gun on it) beside the window, map and opponent of the page; the League app has the same filter for champions.

## Default window

Comps and map bans follow the patch. On 1,266 team-maps of 2026, a team's latest patches (back to 5 maps) predicted its next comp better than its season, its event or its whole history. The API answers those questions on that window when none is named. The pages open on every map instead, so all filters start on Any and mean the same on each page; the latest patches are one choice away. Operator play did not follow the patch.

## Exact windows

A coach can pick a season, an event and a patch range, alone or together. Every stretch of a team's own patches is served. Several seasons or events can be chosen at once where a patch range holds exactly their maps, so only neighbours in time; the filter says "on its own" for the rest. "Last N maps" windows were removed: no page used them.

## What repeats, and what is only history

A habit is a flag only if a team's earlier maps predict its later ones. Everything else is shown as a record of what happened. [evaluation.md](evaluation.md) has the current results.

- Holds: pace, trades, rounds won after planting, the main comp, spots used on most maps, the first map ban.
- Does not hold: plant site, pistol rounds, first contact zone.

## Weapons on the Operator page

Operator, Outlaw, Marshal, Odin and Judge. We compared 18 weapons on 67,780 team-rounds: these show where a team holds an angle, while rifles, pistols and SMGs show how it spends. The Marshal is rare and stays by the owner's choice. The Marshal and the Odin have no heat map, because too few positions exist.

## Veto plan

The old rule took the map with the highest count in a team's own recorded vetoes. It named no map for most picks and deciders, because few series carry a veto, and it did not look at the opponent. The plan now ranks every open map and names the first three.

What it looks at, for each map (`services/veto/form.py`):

- First ban: how often they banned it first when it was open, whether it was their last first ban, how little they play it, how badly they do there in rounds, and how much and how well the opponent plays it.
- Pick: how often they picked it, how much they play it and how well they do there, and how little and how badly the opponent does.
- Decider: both teams' first bans, maps played and rounds there, over the maps still open.

Recent series weigh more. The weights and half-lives were chosen on the 90 vetoed series of the starter data, all before July 2026. `evaluate` counts only the series from July 2026 on (`FORECAST_FROM`); the starter data has none, so its veto test is empty. Change a weight and that day must move too.

Nothing is fitted on Open Access rows, by GRID's terms (8.3). They count as a team's earlier series, but the weights and the scale of the win chance come from the starter data.

The win chance rates teams by rounds, not only by wins: a 13:3 moves a rating more than a 13:11, and a new team moves faster. On the starter data's maps this beat a rating by wins (squared error 0.2009 against 0.2072). It was then scored once on the latest season.

The picks before the series are the hardest: a team rarely picks one map twice in a row.

## Beat the forecast

A coach believes a forecast after testing it. So the veto of a past series can be called step by step, against the first map our history names. Each answer is shown with the count behind it, and it is the only page that replays a past series: "Just show me" gives the steps without a call. Our map for each step comes from earlier series only (`/replay`). The forced second bans are not asked, because we make no call on them.

The agents are called too, player by player, and a series without a recorded veto is called by its agents alone. Our call is the five of the team's last time on the map. A model with weights for the player, the team and the league was tried and was right less often (at best 819 of 1,299 whole fives in 2025, against 834), so there is none. Nor did the player's most played agent on the map, his agents of late or the league's shares help where the last time is old or was lost. There the page says how sure the call is, and names a second agent when it is over 21 days old. The 21 days were chosen on the maps of 2025 and 2026, so the split describes our calls and is no forecast of its own.

The score also counts names in any order: an agent another of the five played. It counts only among the calls already made on that map, so it never gives away a later answer.

A mark on the minimap counts within 10 m of one of the three most used spots of that ability on defence. Smokes and casts from the defender spawn are left out: the place they are cast from says nothing about where to be careful.

## Counters

A counter appears only when its habit's test held up and the share is high enough (thresholds in `core/counters.py`). A spot must also stand out from the league: without that rule the list was nearly all Viper walls, which every team casts.

## Site read, removed

"Three attackers are north at 40 seconds, so it is north" was true of the league, but a team's own habit added nothing. It was removed on the owner's decision.

## Data checks on every load

`database/sql/checks.sql` runs inside the load's transaction: two teams and one winner in every game, ten players, game numbers without a gap, scores that match the games won, and more like these. One wrong row and nothing is saved.

## GRID Open Access as a second source

It has results, comps and vetoes for many more maps, without positions, casts or kills. Its rows share the tables of the starter data and carry a `source`. Where both sources hold a map, scores matched on 368 of 368, and the version with the timeline is kept.

The loader keeps the matches of the teams in the starter data, and only those teams get pages. A coach finds the teams of this hackathon, each with its whole record. The cost: a count over a league we hold only partly covers our teams' games in it.

## Media and places

- Git holds what we may commit: the Riot catalog files the app uses, our own images, screenshots. Team logos and flags are on a small assets server.
- Teams and players have a `country` (for the flag) and a `region` (for filters). A team's region is its league's; a player's follows their country. Russia and Belarus are never shown.
- The facts come from Liquipedia, Logopedia and vlr.gg and are refetched by hand into `grid_loader/src/grid_loader/data/`.

## No comments in the code

A comment ages without a test to notice. What a function does is its name, why it does it is here, and what an endpoint means is in the API docs.
