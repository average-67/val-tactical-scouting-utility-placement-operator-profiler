# evaluate

Tests every call of the app on past maps that the call has not seen. Each test is a class of the shape `Study` in `base/study.py`: a `name`, and `run(store)`. `MapStudy` is the same for a test that runs once per map. `evaluation.py` lists them and runs them in parallel; `markdown.py` writes [docs/evaluation.md](../../../../docs/evaluation.md).

| Folder | What is in it |
| -- | -- |
| `base/` | the classes `Study` and `MapStudy`, playing the games in order of time, series by series, ranges from drawing whole series, one form for results |
| `forecast/` | the chance to win a map and a round, the record on a map |
| `habits/` | which of a team's habits and utility places repeat in its next series, how a team combines its utility, first duels, and whether the lines of the match report held |
| `players/` | the next agents, aim and angles, who holds the Operator and when, survival |
| `records/` | our records compared with GRID's own totals |
| `spots/` | whether spots of a team or a player are used again |
| `veto/` | the veto plan, the first ban, the maps that opponents take away |

To add a test: write the class in the folder of its subject and add it to the list in `evaluation.py`. Why we test this way is in [docs/forecasts.md](../../../../docs/forecasts.md).
