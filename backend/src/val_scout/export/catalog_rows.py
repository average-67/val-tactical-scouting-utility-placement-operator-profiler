import re
from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.export import kept_rows

if TYPE_CHECKING:
    from sqlalchemy import Connection


def tag(name: str) -> str:
    words = [w for w in name.replace("(", " ").split() if w[0].isalnum()]
    return ("".join(w[0] for w in words[:3]) if len(words) > 1 else name[:3]).upper()


# GRID numbers teams of one organisation, as "MIBR (1)" and "MIBR (2)"
NUMBERED = re.compile(r"\s*\(\d+\)$")


def league(event: str) -> str:
    return event.split(" - ", maxsplit=1)[0]


def _latest_first[T: tuple](found: list[T], at: int, key: int) -> list[T]:
    # newest first, a row without a time last; ties by `key`
    by_key = sorted(found, key=lambda r: r[key])
    timed = sorted((r for r in by_key if r[at] is not None), key=lambda r: r[at], reverse=True)
    return [*timed, *(r for r in by_key if r[at] is None)]


# GRID's number dropped; a name two teams then share takes each team's league, and the GRID name
# when the league does not tell them apart either. `found`: (team ID, GRID name, league)
def shown_names(found: list[tuple[str, str, str]]) -> dict[str, str]:
    bare = {team: NUMBERED.sub("", name) for team, name, _ in found}
    twice = Counter(bare.values())
    named = {
        team: f"{bare[team]} · {where}" if twice[bare[team]] > 1 else bare[team]
        for team, _, where in found
    }
    again = Counter(named.values())
    return {team: named[team] if again[named[team]] == 1 else name for team, name, _ in found}


# Use the team's latest game name and latest series league.
def teams(conn: Connection) -> list[tuple]:
    played = defaultdict(list)
    for g in _latest_first(kept_rows.team_games(conn), at=4, key=1):
        played[g.team].append(g)
    series = defaultdict(list)
    for team, *rest in _latest_first(kept_rows.team_series(conn), at=1, key=2):
        series[team].append(rest)
    latest = {team: (found[0].name, league(series[team][0][3])) for team, found in played.items()}
    shown = shown_names([(team, name, where) for team, (name, where) in latest.items()])
    out = []
    for team, found in sorted(played.items()):
        mine = series[team]
        n, won = len(mine), sum(1 for _, _, w, _ in mine if w)
        tagged = tag(NUMBERED.sub("", found[0].name))
        out.append((team, shown[team], tagged, latest[team][1], len(found), n, won))
    return out
