from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Share
from val_scout.core.rules import PROTECT_BEST_LEAST, PROTECT_PLAYED_LEAST
from val_scout.dao.reads.games import window_games
from val_scout.dao.reads.rounds import veto_steps
from val_scout.dao.store import kept
from val_scout.schemas.common import Suggestion
from val_scout.schemas.enums import CounterRule, SuggestionAction, VetoAction
from val_scout.schemas.veto import ProtectOut
from val_scout.services.matches.slices import games_in
from val_scout.services.veto import history as veto

if TYPE_CHECKING:
    from collections.abc import Mapping

    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Slice
    from val_scout.services.veto.history import Steps

type Record = Mapping[str, tuple[int, int]]


def best_win_rate(record: Record, least: int = PROTECT_BEST_LEAST) -> str | None:
    eligible = [m for m, (_, n) in record.items() if n >= least]
    return min(
        eligible, key=lambda m: (-record[m][0] / record[m][1], -record[m][1], m), default=None
    )


def most_played(record: Record, least: int = PROTECT_PLAYED_LEAST) -> str | None:
    if sum(n for _, n in record.values()) < least:
        return None
    return min(record, key=lambda m: (-record[m][1], m), default=None)


type Bans = list[tuple[str, str]]


def first_bans_of(steps: Steps) -> Bans:
    first: dict[str, str] = {}
    for team, action, m in steps:
        if team and action == VetoAction.ban:
            first.setdefault(team, m)
    return list(first.items())


@kept
def first_bans(store: Store) -> dict[int, Bans]:
    return {series: first_bans_of(steps) for series, steps in veto_steps(store).items()}


def _record(store: Store, s: Slice, pool: set[str]) -> dict[str, tuple[int, int]]:
    played, won = Counter[str](), Counter[str]()
    for g in games_in(store, s):
        if g.map in pool:
            played[g.map] += 1
            won[g.map] += g.winner == s.team
    return {m: (won[m], n) for m, n in played.items()}


def build(store: Store, s: Slice) -> ProtectOut | None:
    if not (vetoed := veto.series(store, s)):
        return None
    banned = first_bans(store)
    mine = {g.series for g in games_in(store, s)}
    faced = [
        next(m for team, m in banned[series] if team != s.team)
        for series in sorted(mine)
        if any(team != s.team for team, _ in banned.get(series, ()))
    ]
    others = {
        g.series
        for g in window_games(store, s.window)
        if s.team not in g.teams and s.opponent in {None, *g.teams}
    }
    league = Counter(m for series in others for _, m in banned.get(series, ()))
    record = _record(store, s, {m for _, _, m in vetoed[0]})
    picks = {
        CounterRule.best_win_rate: best_win_rate(record),
        CounterRule.most_played: most_played(record),
    }
    found = [
        Suggestion(
            subject=m,
            action=SuggestionAction.ban,
            rate=Share(count=faced.count(m), total=len(faced)),
            league=Share(count=league[m], total=league.total()),
            why=rule,
        )
        for rule, m in picks.items()
        if m is not None and faced
    ]
    return ProtectOut(suggestions=found) if found else None
