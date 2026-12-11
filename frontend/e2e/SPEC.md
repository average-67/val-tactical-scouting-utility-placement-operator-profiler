# Roundbook spec matrix

Hackathon brief, Category 1, one row per point. A point is "done" only when a test in `spec.spec.ts` proves it. Run with `npm run e2e`.

| Spec point | Where in the app | Status | Test |
| -- | -- | -- | -- |
| Utility placement: where a specific ability is used | Utility page: answer sentences, map, ability table | done | utility verdict: the answer sentence names an ability, a percentage and x/n rounds |
| Priority order: placed utility, then recon, smokes, reactive stall, flashes | Utility page: ability table groups | done | placeable utility: the Utility page lists abilities in the brief order |
| Placeable utility (Cypher trapwires, Killjoy bots, Vyse walls, Chamber trips) | Utility table "Placed" group; Report sentence | done | placeable utility ...; judge sentence 1 |
| Operator: how often a team buys or holds it | Operator page: verdict sentence, "Who holds it?" buy breakdown | done | operator: names the holder ...; operator: buy breakdown ... |
| Odin possession | Operator page | blocked by backend, in progress (weapon switch) | fixme: Operator weapon switch |
| Which agent or player uses it | Operator page: "Who holds it?" | done | operator: names the holder with a rate and x/n, and the agent they play most |
| Visual map of defensive set-ups, forward vs passive | Operator page: holder map and "When is the holder forward?" | done | operator: holder map shows positions ...; operator: forward versus held back ... |
| Does possession shift between players | Operator page: "Maps where it changed hands", mid-round pickup | partial (players, not agents) | operator: hand-offs ... |
| Possession pays off | Operator page: won with and without it | done | operator: possession and win rate ... |
| Filter: opponent | Head to head only; no opponent filter on Utility or Operator | partial | opponent filter: Head to head compares two teams with x/n |
| Filter: map | Utility, Operator, Players, Spots | done | utility filter: map ...; operator filters: map and side ... |
| Filter: player | Utility page | done | utility filter: player ... |
| Filter: agent | Utility page | done | utility filter: agent ... |
| Filter: composition | no page filters or shows compositions | missing | fixme: Composition filter |
| Filter: patch | Window field "Patch" (single patch); ranges from-to | blocked by backend, in progress | window filter: Patch select ... (single patch only) |
| Filter: side | Utility, Operator | done | utility filter: side ...; operator filters: map and side ... |
| Filter: weapon (Odin, Outlaw, Marshal) | Operator page | blocked by backend, in progress | fixme: Operator weapon switch |
| Filter: specific ability | Utility page | done | utility filter: ability ... |
| Heatmaps, light and dark density | Utility, Operator, Spots: Heat view with legend and hover | done | utility map: heat view ...; operator: holder map ... |
| Hard numbers ("75/100 rounds") | every page | done | evidence: every tendency on Report carries rounds analysed |
| Evidence: sample size, rounds, frequency | every page | done | evidence ...; plus pages.spec "puts a sample beside every percentage" |
| Anti-strat suggestions for Cloud9 | no page | missing | fixme: Anti-strat suggestions |
| Self-scouting: the same analysis on Cloud9's own matches | team picker, Cloud9 is the default team | done | self-scouting: the same pages open for Cloud9 itself |
| Judge insight 1: opponent's Sentinel utility at a point on a map | Summary: "Where does their utility go?" | done | judge sentence 1 |
| Judge insight 2: Operator holder forward 0-20 s vs 20-40 s | Summary: "How does the Operator player hold?" | done | judge sentence 2 |
