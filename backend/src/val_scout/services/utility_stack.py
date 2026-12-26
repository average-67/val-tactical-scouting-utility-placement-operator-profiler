from collections import Counter, defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

from val_scout.core.abilities import rule_smoke, utility_class
from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.rules import SMOKE_BY, SMOKES_TOGETHER, STACK_CASTS, UTILITY_BUCKETS
from val_scout.dao.build_reads import positions as position_reads
from val_scout.dao.by_window import ByWindow
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import SmokeByRow, StackedRow, TimeRow
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Connection

Cast = tuple[float, str | None, str | None]  # (t, ability, slot)
TIME_KINDS = ("placeable", "recon", "smoke", "wall", "stall", "flash")

SideTotals = dict[tuple[str, str], int]  # (team, side) to the rounds played


class Stack:
    def __init__(self) -> None:
        self.rounds = 0
        self.casts: Counter[str] = Counter()  # ability to casts in the stacked rounds


Stacks = dict[str, dict[tuple[str, str, str], Stack]]  # team to (side, area, kind)


def _read_totals(conn: Connection, map_name: str, windows: list[str]) -> dict[str, SideTotals]:
    out: dict[str, SideTotals] = {w: {} for w in windows}
    for team, window, side, n in position_reads.side_rounds(
        conn, rows.kept(conn), map_name, windows
    ):
        out[window][team, side] = n
    return out


# A round is stacked on an area when the team cast STACK_CASTS or more setups of one kind from
# cells of that area (the area is the nearest callout of the cell); only counts leave this fold.
def _read_stacks(conn: Connection, map_name: str, windows: list[str]) -> dict[str, Stacks]:
    out: dict[str, Stacks] = {w: defaultdict(lambda: defaultdict(Stack)) for w in windows}
    for (team, window, _game, _round, side), found in groupby(
        position_reads.cast_rounds(conn, rows.kept(conn), map_name, windows),
        key=lambda round_row: (
            round_row.team_id,
            round_row.window,
            round_row.game_id,
            round_row.round,
            round_row.side,
        ),
    ):
        per_area: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
        for r in found:
            kind = utility_class(r.ability, r.slot)
            if kind not in ("other", "ultimate"):
                per_area[near(map_name, r.cell) or "", kind][r.ability] += r.n
        for (area, kind), casts in per_area.items():
            if casts.total() >= STACK_CASTS:
                stack = out[window][team][side, area, kind]
                stack.rounds += 1
                stack.casts += casts
    return out


# the tested rule: defense rounds with 3+ placeables, anywhere on the map
def _read_placeable(
    conn: Connection, map_name: str, windows: list[str]
) -> dict[str, dict[str, int]]:
    out: dict[str, dict[str, int]] = {w: {} for w in windows}
    for team, window, n in position_reads.placeable_rounds(
        conn, rows.kept(conn), map_name, windows, STACK_CASTS
    ):
        out[window][team] = n
    return out


placeable_rounds = per_run(ByWindow(_read_placeable))
side_totals = per_run(ByWindow(_read_totals))
stacks = per_run(ByWindow(_read_stacks))


def prepare(conn: Connection, map_name: str, windows: set[str]) -> None:
    side_totals.prepare(conn, map_name, windows)
    stacks.prepare(conn, map_name, windows)
    placeable_rounds.prepare(conn, map_name, windows)
    timed.prepare(conn, map_name, windows)


def build(conn: Connection, team: str, window: str, map_name: str) -> list[StackedRow]:
    totals = side_totals(conn, map_name, window)
    found = stacks(conn, map_name, window).get(team, {})
    return [
        StackedRow(
            side=Side(side),
            area=area,
            kind=kind,
            rounds=Share(count=s.rounds, total=totals.get((team, side), 0)),
            abilities=sorted(s.casts, key=lambda a: (-s.casts[a], a))[:3],
        )
        for (side, area, kind), s in sorted(found.items(), key=lambda kv: (-kv[1].rounds, kv[0]))
    ]


def stacked_rounds(conn: Connection, team: str, window: str, map_name: str) -> Share:
    total = side_totals(conn, map_name, window).get((team, Side.defender), 0)
    return Share(count=placeable_rounds(conn, map_name, window).get(team, 0), total=total)


# a team's casts of one round in clock order, streamed: nothing but the round is held
def round_casts(
    conn: Connection, map_name: str, windows: list[str]
) -> Iterator[tuple[str, str, list[Cast]]]:
    for (team, window, _game, _round), found in groupby(
        position_reads.cast_times(conn, rows.kept(conn), map_name, windows),
        key=lambda r: (r.team_id, r.window, r.game_id, r.round),
    ):
        yield team, window, [(t, a, s) for *_, t, a, s in found]


def _bucket(t: float) -> int | None:
    return next((i for i, (lo, hi) in enumerate(UTILITY_BUCKETS) if lo <= t < hi), None)


class Timed:
    def __init__(self) -> None:
        self.with_kind: Counter[tuple[int, str]] = Counter()  # (window, kind) to rounds
        self.smokes: Counter[int] = Counter()  # window to rounds with 2+ smokes
        self.smoke_by: Counter[int] = Counter()  # seconds mark to rounds with a first smoke by it


def _read_timed(conn: Connection, map_name: str, windows: list[str]) -> dict[str, dict[str, Timed]]:
    out: dict[str, dict[str, Timed]] = {w: defaultdict(Timed) for w in windows}
    for team, window, casts in round_casts(conn, map_name, windows):
        found = out[window][team]
        kinds: set[tuple[int, str]] = set()
        smokes: Counter[int] = Counter()
        for t, ability, slot in casts:
            kind, at = utility_class(ability, slot), _bucket(t)
            if kind in TIME_KINDS and at is not None:
                kinds.add((at, kind))
                smokes[at] += kind == "smoke"
        found.with_kind.update(kinds)
        found.smokes.update(at for at, n in smokes.items() if n >= SMOKES_TOGETHER)
        first = min((t for t, a, s in casts if rule_smoke(a, s)), default=None)
        found.smoke_by.update(w for w in SMOKE_BY if first is not None and first <= w)
    return out


timed = per_run(ByWindow(_read_timed))


def _rounds_on(conn: Connection, team: str, window: str, map_name: str) -> int:
    return sum(n for (t, _), n in side_totals(conn, map_name, window).items() if t == team)


def by_time(conn: Connection, team: str, window: str, map_name: str) -> list[TimeRow]:
    found = timed(conn, map_name, window).get(team)
    total = _rounds_on(conn, team, window, map_name)
    if found is None:
        return []
    return [
        TimeRow(
            start=lo,
            end=hi,
            kind=kind,
            rounds_with=Share(count=found.with_kind[i, kind], total=total),
            rounds_two_plus=Share(count=found.smokes[i], total=total) if kind == "smoke" else None,
        )
        for i, (lo, hi) in enumerate(UTILITY_BUCKETS)
        for kind in TIME_KINDS
        if found.with_kind[i, kind]
    ]


def smoke_by(conn: Connection, team: str, window: str, map_name: str) -> list[SmokeByRow]:
    found = timed(conn, map_name, window).get(team)
    total = _rounds_on(conn, team, window, map_name)
    if found is None:
        return []
    return [
        SmokeByRow(by_s=w, rounds=Share(count=found.smoke_by[w], total=total)) for w in SMOKE_BY
    ]
