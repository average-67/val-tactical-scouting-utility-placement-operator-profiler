# Features

The questions of a coach that Vantage answers, where to find each answer, and what stands behind it.

- **Call**: it held up on maps it had not seen, so a coach may plan on it.
- **Estimate**: worked out and not read from the data, and shown as such.
- **Record**: a count of what happened, beside the league where there is one. No promise about the next match.

The name in brackets is the row of the test in [evaluation.md](evaluation.md) or on the Accuracy page. How the tests work is in [forecasts.md](forecasts.md). Paths are short for `/api/teams/{team}/…`, unless they start with `/api`.

## Before the veto

| Question | Page | Endpoint | Behind it |
| -- | -- | -- | -- |
| What should we do about this opponent? | Start | `veto/plan`, `operator`, `spots` | as the answers it joins |
| Which map will they ban first, which will they pick, which is left? | Head to head | `veto/plan` | first ban and picks: call (`veto_first_ban`, `veto_pick`); decider: history (`veto_decider`) |
| Which map do they ban first within one event? | Maps | `counters` | call (first map ban within one event) |
| Which of our maps do opponents ban first? | Maps | `counters` | call (`protect_…`) |
| What did they ban and pick, and how did they do there? | Maps | `veto`, `overview` | record |
| Who is likelier to win this map? | Head to head | `matchup` | estimate (map win chance) |
| Where do the two teams differ? | Head to head | `matchup` | as the habits it compares |

## The players and their agents

| Question | Page | Endpoint | Behind it |
| -- | -- | -- | -- |
| Which agents will the five play on this map? | Players | `players` | call (`next_agent`, `next_five`) |
| How does each player fight, on which agent, map and side? | Players | `players` | record |
| Who trades whom, who wins the last fights, who opens the round? | Players | `players` | record |
| How much utility do they use, and how much is left? | Utility, Head to head | `players` | record |

## The game on the map

| Question | Page | Endpoint | Behind it |
| -- | -- | -- | -- |
| Who holds the Operator, how often, on which buys? | Weapons | `operator` | call for the team, the agent and the buy (Operator hold, Operator agent, Operator held by buy) |
| Does the Operator stand forward or hold back on defence? | Weapons, Start | `maps/operator` | call (Operator on defense, forward or held back) |
| Where does a player stand with a gun, and when in the round? | Weapons, Start | `maps/positions` | record |
| From where do they kill with a weapon? | Weapons | `maps/operator`, `maps/fights` | record |
| Which utility comes to the same spot again and again? | Utility, Start | `spots` | call (utility spot) |
| Which player sets it, and where does it point? | Utility | `spots` | call (owned utility spot, aimed the same way) |
| How early is the first smoke, and do two flashes go together? | Utility | `maps/utility` | call (`smoke_by_window`, `flash_chain`) |
| Where do they cast from? | Utility | `maps/utility` | record, by the place of the caster |

## Round after round

| Question | Page | Endpoint | Behind it |
| -- | -- | -- | -- |
| Do they play fast, trade, hold after the plant? | Habits | `habits` | call (`pace`, `trade`, `post_plant`) |
| Do they buy light after a lost pistol? | Habits | `habits` | call (`light_buy`) |
| Which five agents do they start from? | Habits | `habits` | call (`comp`) |
| Where, when and by whom is the spike planted? | Habits | `spike` | record |
| How do they spend, and which buys win? | Economy | `overview`, `habits` | record |

## Past matches and paper

| Question | Page | Endpoint | Behind it |
| -- | -- | -- | -- |
| What happened in that map, round by round? | the page of a match | `history`, `matches/{series}/{game_number}` | record |
| What did one round look like? | Replay, on the page of a match | `matches/{series}/{game_number}/rounds/{number}` | record |
| Would our calls have named their maps and agents? | Beat the forecast, the page of a match | `replay/{series}` | call (`next_agent`, `veto_first_ban`) |
| What do I take to the desk? | Match report | `sheet` | as the answers on it |
| How far can I trust all this? | Accuracy | `/api/accuracy` | every test |

## In every answer

- **Filters**: season, event and patches; map, side, opponent and agent where they make sense. See [api.md](api.md#which-maps-count).
- **The league beside the team**, counted over maps the team did not play.
- **Its sample**: "60% (12/20 rounds)".

## Tried, and left out

- **A team's strength on one map as a call.** The record on the map predicted worse than the team's share of rounds over all maps.
- **The site they go to, read from where they stand early.** It works for the league, but a team's own habit adds nothing.
- **How fast defenders rotate.** Teams do not differ once map and site are the same.
- **"Attack the site they set up on".** The effect belongs to the spots every team uses, not to this team.
- **The last 5, 10 or 20 maps.** No page needed them beside season, event and patches.

What was tested and shown as a record only is in [forecasts.md](forecasts.md#what-did-not-hold-up).
