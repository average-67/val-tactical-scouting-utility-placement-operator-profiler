# services

What each page shows is counted here, over the rows that `dao/` reads. No SQL and no sentences. Most modules have one function to start from, `build(store, team, window, …)`.

| Folder | What is in it |
| -- | -- |
| `live/` | the data of the current load, and its swap when a new one is there; the list of questions; the windows, teams, logos and test results |
| `veto/` | the history of map bans and picks, a team's form on each map, and the veto plan |
| `rounds/` | habits, money, the spike and the record round by round |
| `operator/` | who holds the Operator and the other big guns, and when they stand forward |
| `spots/` | the places a team uses again and again: finding, grouping, naming and choosing them |
| `utility/` | how often utility is used, stacked and combined |
| `fights/` | kills, duels, angles, aim and hits |
| `map/` | layers and landmarks of a map |
| `players/` | the line-up, what stands out in a player, and the next five agents |
| `matchup/` | two teams side by side: ratings, counters, calls that held up, the match report |
| `matches/` | the history of a team, one map or round, and the replay and review of a past series |

How a request gets here is in [docs/api.md](../../../../docs/api.md).
