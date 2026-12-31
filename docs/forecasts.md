# Forecasts

The app makes calls about the next match. This is how a call is made, and how we find out if it is any good. The results are in [evaluation.md](evaluation.md) and on the Accuracy page.

## Three rules

1. **No call sees its own future.** A call about a match uses only maps that started before it. We play the seasons again in order of time, and score each call before its match is added.
1. **A call must beat a plain guess.** "They ban what everyone bans" is a good guess, so our score stands beside the league's.
1. **A call that did not hold up is not a call.** It is shown as a record of what happened, with its count, and never as advice.

The code that answers a coach is the code that is tested. There is no second version for the test that could be better or worse than the app.

## From a test to a page

```mermaid
flowchart LR
  db[("Maps with<br/>a timeline")]
  walk["Earlier maps<br/>make the call"]
  score["The next one<br/>scores it"]
  range["Range from<br/>whole series"]
  verdict{"Better than<br/>a plain guess?"}
  flag["Shown as a call"]
  record["Shown as a record"]
  db --> walk --> score --> range --> verdict
  score -->|next match| walk
  verdict -->|yes| flag
  verdict -->|no| record
```

- **Ranges.** Maps of one series are alike, so the range of a result comes from drawing whole series again and again, not single maps. A gain counts only if the whole 95% range is above zero.
- **Beyond being good.** A strong team is ahead in most numbers. So a team's habit is compared with the league on the same side, and a player's survival with his team's share of rounds won.
- **Settings** were chosen on the hackathon's files. [evaluation.md](evaluation.md) says for each test which maps made the call and which scored it.
- **Only the hackathon's files.** No call is fitted or tested on GRID Open Access rows, as its [terms](data-pipeline.md#grid-open-access) ask. In the app itself they do count as a team's earlier maps.

`uv run val-scout evaluate` runs every test, writes [evaluation.md](evaluation.md) and saves the result in the database, where the Accuracy page reads it.

## How the tests are built

The code is in [evaluate/](../backend/src/val_scout/evaluate/README.md). Every test is a class with one shape, `Study`: it has a `name`, and `run(store)` gives its result.

```python
class Study[Result](ABC):
    name: ClassVar[str]

    @abstractmethod
    def run(self, store: Store) -> Result: ...
```

`evaluation.py` has the list of all studies and runs them side by side, each in a process of its own. A new test is a new class and one more line in that list.

## Our main calls

**Where utility goes.** A spot is a place where a team casts the same ability in several maps. A spot counts as a habit when it is used in most of a team's maps and stands out from what every team does. Spots seen in 4 or more maps, and in 80% of them, came back in 4,648 of 7,216 later maps (64%), against 50% for the league's own rate.

**The next five agents.** We name the five of the team's last time on the map, and a new player takes the agent left over. This was right for 3,702 of 4,916 agents. A model with weights for the player, the team and the league was tried and was right less often, so there is none. When the last time is long ago, the page says that the call is less sure and names a second agent.

**The map veto.** The plan ranks every open map by what both teams banned, picked, played and won before, with newer series weighing more. Its weights were chosen on the 90 vetoed series in the hackathon's files. No series is left there to test them on, so the test of the veto is still empty, and the app says so.

**The chance to win a map.** An Elo rating by rounds: a 13:3 moves it more than a 13:11. The favourite won 297 of 420 maps of the latest season.

**Habits.** Pace, trades, rounds won after a plant, buys after a lost pistol and the main five agents repeat, and are shown as calls.

## What did not hold up

- Which site a team plants on, how it spreads out on attack, and pistol rounds do not repeat enough to be a call.
- Reading the site from where the attackers stand works for the league, but a team's own habit adds nothing.
- The place where a team's Operator kills most, and the places where its utility hits most, do not repeat.
- Guessing who holds the Operator by the agent is worse than naming the player who held it most.

## What the app does with it

- `GET /api/teams/{team}/flags` gives only the calls that held up.
- `GET /api/accuracy` lists every test: ours, the plain guess, the number of tries, and whether it held up, is a record only, or had too few maps to say.
- **Beat the forecast** lets a coach test us: take a past series, call each step, then see your call, ours and what the team did. Our calls there come from earlier maps only.
