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
- **One cut.** A habit, utility or Operator call reads everything that started before the series. Spots and the first ban in an event read what started before the event.
- **Settings** were chosen on the hackathon's files. [evaluation.md](evaluation.md) says for each test which maps made the call and which scored it.
- **Which maps.** A test reads every match in the database, because the pages count them all too. A test is only smaller for one of two reasons, and its study says so with `hackathon_only = True`: it needs round by round data, which only the hackathon's files have, or the call has learned weights or tuned settings, which the [terms](data-pipeline.md#grid-open-access) of GRID Open Access do not let us fit or test on its maps without GRID's written approval.

`uv run val-scout evaluate` runs every test, writes [evaluation.md](evaluation.md) and saves the result in the database, where the Accuracy page reads it. The page shows what the tests gave on that database; a call that did not hold, or a missing test, never stops the app. Before a release we run it with `--strict` on the full database: it prints every call that did not hold and ends with exit code 1.

## Call, history or check

Every row of the Accuracy page has a use. A **call** is what the app says about the next game. **History** is shown only as what happened: it was tested and does not tell the next game. A **check** compares our own record with GRID's totals, such as a map's score counted round by round.

## How the tests are built

The code is in [evaluate/](../backend/src/val_scout/evaluate/README.md). Every test is a class with one shape, `Study`: it has a `name`, and `run(store)` gives its result.

```python
class Study[Result](ABC):
    name: ClassVar[str]
    hackathon_only: ClassVar[bool] = False

    @abstractmethod
    def run(self, store: Store) -> Result: ...
```

`evaluation.py` has the list of all studies and runs them side by side, each in a process of its own. A new test is a new class and one more line in that list.

## Our main calls

**Where utility goes.** A spot is a place where a team casts the same ability in several maps. Spots seen in 4 or more maps and in 80% of them came back in 6,049 of 9,290 later chances (65%), against 50% for how often other teams use the same spot. Spots seen less often hold too, by less.

**The next five agents.** We name the five of the team's last time on the map, and a new player takes the agent left over. This was right for 47,110 of 61,021 agents, against 37,094 for the agent the player took most on that map. When the last time is long ago, the page says that the call is less sure and names a second agent.

**The map veto.** A ban or a pick is the map the team banned first (picked) most often over its last 10 vetoed series, the newest counting 1, the one before 1/2, then 1/3 and so on; ties go to what all teams did in the last 10. The first ban was right in 470 of 933 cases, against 165 for the map all teams ban first most often, and a pick in 253 of 941 against 148. So the call is what a coach would do alone, counting the team's bans; what it beats is the league's list. The decider, the maps both teams played most, does not hold and is history. This rule was chosen on the hackathon's series. A version with settings tuned there scored higher and is not used, because tuned settings stay off Open Access maps.

**The chance to win a map.** An Elo rating by rounds: a 13:3 moves it more than a 13:11. Over all seasons its favourite won 749 of 1,072 maps, against 716 for the team with the better record. With under 10 earlier maps it does not hold.

**The chance to win a round**, from the side, both buys and the score: the side of 50% it named came true in 49,738 of 79,124 rounds, against 40,844 for the side that wins more rounds.

**Who has the Operator.** Before agents are picked, the player with the best Operator share on the agent he last played on the map (1,846 of 2,540 maps, against 1,731 for the player who had it most on the map before). Once agents are picked, the player on the agent that all teams give it to most (2,222 against 1,763).

**Habits.** A habit is a call only if two tests hold: teams above or below all teams on the same maps and sides stay so in their next series, and the team's earlier rate forecasts the rounds. Pace, trades, gun buys with an Operator, rounds won after a plant, light buys and the main five agents do. Trades and post-plant are mostly because strong teams do it where the page says so.

**Utility habits.** Three or more traps in one area, a flash together with a wall, other flash combinations and the early smoke are walked series by series, as the app reads them. A walk event by event was tried first and failed for stacked traps and flash with wall. For stacked traps one half of the series alone does not confirm it.

## What did not hold up

- Pistol rounds say no more than how often the team wins rounds, checked on all maps.
- Spacing on attack keeps about one point and does not forecast rounds; the agents and the map explain it.
- Early utility is shown nowhere with the league's figure, so it is history.
- Where a team's utility hits enemies does not repeat: it is where enemies stood.
- The place where a team's Operator stands at the start of a round, where it kills most, and an Operator that changes hands are not habits of a team. Rounds won with it, its holder's first duels and late full buys are history too.
- A team's record on one map says less than its record over all maps.
- A teammate's flash does not win the first duel.

## What the app does with it

- `GET /api/teams/{team}/flags` gives only the calls that held up.
- `GET /api/accuracy` lists every test: ours, the plain guess, the number of tries, whether it held up, and whether it is a call, history or a check.
- **Beat the forecast** lets a coach test us: take a past series, call each step, then see your call, ours and what the team did. Our calls there come from earlier maps only.
