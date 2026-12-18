# Roundbook spec matrix

Hackathon brief, Category 1, one row per point. A point is "done" only when an e2e test proves it (`spec.spec.ts` unless another file is named). Run with `npm run e2e`.

| Spec point | Where in the app | Status | Test |
| -- | -- | -- | -- |
| Utility placement: where a specific ability is used | Utility page: answer sentences, map, ability table | done | utility verdict: the answer sentence names an ability, a percentage and x/n rounds |
| Priority order: placed utility, then recon, smokes, reactive stall, flashes | Utility page: ability table groups | done | placeable utility: the Utility page lists abilities in the brief order |
| Placeable utility (Cypher trapwires, Killjoy bots, Vyse walls, Chamber trips) | Utility table "Placed" group; Report sentence | done | placeable utility ...; judge sentence 1 |
| Operator: how often a team buys or holds it | Operator page: verdict sentence, "Who holds it?" buy breakdown | done | operator: names the holder ...; operator: buy breakdown ... |
| Odin possession | Operator page: weapon switch | done | operator.spec: Operator weapon switch: weapons with images, thin weapons greyed with a reason |
| Which agent or player uses it | Operator page: "Who holds it?" | done | operator: names the holder with a rate and x/n, and the agent the Operator was held on most |
| Visual map of defensive set-ups, forward vs passive | Operator page: holder map and "When is the holder forward?" | done | operator: holder map shows positions ...; operator: forward versus held back ... |
| Does possession shift between players | Operator page: "Maps where it changed hands", mid-round pickup | partial (players, not agents) | operator: hand-offs ... |
| Possession pays off | Operator page: won with and without it | done | operator: possession and win rate ... |
| Filter: opponent | Utility and Operator (`against`), Head to head and Map veto (`vs`) | partial (the test covers Head to head only) | opponent filter: Head to head compares two teams with x/n |
| Filter: map | Utility, Operator, Players, Spots | done | utility filter: map ...; operator filters: map and side ... |
| Filter: player | Utility page | done | utility filter: player ... |
| Filter: agent | Utility page | done | utility filter: agent ... |
| Filter: composition | no page filters or shows compositions | missing | fixme: Composition filter |
| Filter: patch | Window field "Patch", one patch or a range from-to | done | window filter: Patch select ...; window filter: a patch range from-to ... |
| Filter: side | Utility, Operator | done | utility filter: side ...; operator filters: map and side ... |
| Filter: weapon (Odin, Outlaw, Marshal, Judge) | Operator page | done | operator.spec: Operator weapon switch ... |
| Filter: specific ability | Utility page | done | utility filter: ability ... |
| Heatmaps, light and dark density | Utility, Operator, Spots: Heat view with legend and hover | done | utility map: heat view ...; operator: holder map ... |
| Hard numbers ("75/100 rounds") | every page | done | evidence: every tendency on Start carries rounds analysed |
| Evidence: sample size, rounds, frequency | every page | done | evidence ...; plus pages.spec "puts a sample beside every percentage" |
| Anti-strat suggestions for Cloud9 | Counters page | done | anti-strat suggestions: the Counters page lists a counter with its x/n rounds |
| Self-scouting: the same analysis on Cloud9's own matches | team picker, Cloud9 is the default team | done | self-scouting: the same pages open for Cloud9 itself |
| Judge insight 1: opponent's Sentinel utility at a point on a map | Start: key call "goes down in" | done | judge sentence 1 |
| Judge insight 2: Operator holder forward 0-20 s vs 20-40 s | Start: key call "holds forward" | done | judge sentence 2 |
