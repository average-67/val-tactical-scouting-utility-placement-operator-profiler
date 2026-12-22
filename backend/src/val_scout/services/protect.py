from collections import defaultdict
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.core.rules import PROTECT_BEST_LEAST, PROTECT_PLAYED_LEAST
from val_scout.dao.build_reads import vetoes as veto_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.common import Suggestion
from val_scout.schemas.enums import CounterRule, SuggestionAction
from val_scout.schemas.veto import ProtectOut
from val_scout.services import overview, rows
from val_scout.services.veto import history as veto

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping

    from sqlalchemy import Connection

type Record = Mapping[str, tuple[int, int]]  # map -> (won, played)


def best_win_rate(record: Record, least: int = PROTECT_BEST_LEAST) -> str | None:
    eligible = [m for m, (_, n) in record.items() if n >= least]
    return min(
        eligible, key=lambda m: (-record[m][0] / record[m][1], -record[m][1], m), default=None
    )


def most_played(record: Record, least: int = PROTECT_PLAYED_LEAST) -> str | None:
    if sum(n for _, n in record.values()) < least:
        return None
    return min(record, key=lambda m: (-record[m][1], m), default=None)


# `bans` are (series, team, map) in veto order; each series' first ban of each team
def first_per_team(
    bans: Iterable[tuple[str, str | None, str]],
) -> dict[str, list[tuple[str, str]]]:
    out: dict[str, list[tuple[str, str]]] = defaultdict(list)
    seen: dict[str, set[str]] = defaultdict(set)
    for sid, team, m in bans:
        if team and team not in seen[sid]:
            seen[sid].add(team)
            out[sid].append((team, m))
    return out


@per_run
@cache
def first_bans(conn: Connection) -> dict[str, list[tuple[str, str]]]:
    return first_per_team((sid, team, m) for sid, team, m in veto_reads.ban_steps(conn))


@per_run
@cache
def window_teams(conn: Connection) -> dict[str, dict[str, set[str]]]:
    out: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    for team, window, sid, _ in veto_reads.window_series(conn, rows.kept(conn)):
        out[window][sid].add(team)
    return out


def build(conn: Connection, team: str, window: str) -> ProtectOut | None:
    record = overview.records(conn).get((team, window))
    vetoed = veto.series(conn).get((team, window))
    if record is None or not vetoed:
        return None
    pool = {m for _, _, m in vetoed[0]}
    on_pool = {m: found for m, found in record.maps.items() if m in pool}
    banned = first_bans(conn)
    series = window_teams(conn)[window]
    opposing = (
        [m for t, m in banned.get(sid, []) if t != team]
        for sid, teams in sorted(series.items())
        if team in teams
    )
    faced = [bans[0] for bans in opposing if bans]
    league: dict[str, int] = defaultdict(int)
    for sid, teams in series.items():
        if team not in teams:
            for _, m in banned.get(sid, []):
                league[m] += 1
    slots = sum(league.values())
    picks = {
        CounterRule.best_win_rate: best_win_rate(on_pool),
        CounterRule.most_played: most_played(on_pool),
    }
    found = [
        Suggestion(
            subject=m,
            action=SuggestionAction.ban,
            rate=Share(count=faced.count(m), total=len(faced)),
            league=Share(count=league[m], total=slots),
            why=rule,
        )
        for rule, m in picks.items()
        if m is not None and faced
    ]
    return ProtectOut(suggestions=found) if found else None
