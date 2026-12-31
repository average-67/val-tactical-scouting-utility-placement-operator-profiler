from collections import Counter, defaultdict
from itertools import groupby
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.abilities import rule_smoke, utility_class
from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.floor import cell_at, inside
from val_scout.core.rules import SMOKE_BY, SMOKES_TOGETHER, STACK_CASTS, UTILITY_BUCKETS
from val_scout.dao.reads.events import casts
from val_scout.dao.reads.rounds import round_facts
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import SmokeByRow, StackedRow, TimeRow
from val_scout.services.slices import games_in

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.dao.reads.events import Cast
    from val_scout.dao.store import Store
    from val_scout.services.slices import Slice

TIME_KINDS = ("placeable", "recon", "smoke", "wall", "stall", "flash")
TOP_ABILITIES = 3


class CastRound(NamedTuple):
    game: int
    round: int
    side: str
    casts: list[Cast]

    @property
    def used(self) -> list[Cast]:
        return [c for c in self.casts if c.t >= 0 and c.slot != "passive"]


def cast_rounds(store: Store, s: Slice) -> list[CastRound]:
    found = casts(store, s.map or "")
    return [
        CastRound(g.game, number, made[0].side, made)
        for g in games_in(store, s)
        for number, rows in groupby(found.get((g.game, s.team), ()), key=attrgetter("round"))
        for made in [list(rows)]
    ]


def side_totals(store: Store, s: Slice) -> Counter[str]:
    facts = round_facts(store)
    return Counter(
        fact.side for g in games_in(store, s) for fact in facts.get((g.game, s.team), {}).values()
    )


def _stacks(map_name: str, made: Iterable[Cast]) -> dict[tuple[str, str], Counter[str]]:
    areas: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    for c in made:
        kind = utility_class(c.ability, c.slot)
        if kind in TIME_KINDS and inside(c.u, c.v):
            areas[near(map_name, cell_at(c.u, c.v)) or "", kind][c.ability] += 1
    return {at: found for at, found in areas.items() if found.total() >= STACK_CASTS}


def stacked(rounds: list[CastRound], totals: Counter[str], map_name: str) -> list[StackedRow]:
    count: Counter[tuple[str, str, str]] = Counter()
    abilities: dict[tuple[str, str, str], Counter[str]] = defaultdict(Counter)
    for r in rounds:
        for (area, kind), found in _stacks(map_name, r.used).items():
            count[r.side, area, kind] += 1
            abilities[r.side, area, kind] += found
    return [
        StackedRow(
            side=Side(key[0]),
            area=key[1],
            kind=key[2],
            rounds=Share(count=n, total=totals[key[0]]),
            abilities=sorted(abilities[key], key=lambda a, m=abilities[key]: (-m[a], a))[
                :TOP_ABILITIES
            ],
        )
        for key, n in sorted(count.items(), key=lambda kv: (-kv[1], kv[0]))
    ]


def placeables(made: Iterable[Cast]) -> int:
    return sum(utility_class(c.ability, c.slot) == "placeable" for c in made)


def stacked_rounds(rounds: list[CastRound], totals: Counter[str]) -> Share:
    n = sum(r.side == Side.defender and placeables(r.used) >= STACK_CASTS for r in rounds)
    return Share(count=n, total=totals[Side.defender])


def _bucket(t: float) -> int | None:
    return next((i for i, (lo, hi) in enumerate(UTILITY_BUCKETS) if lo <= t < hi), None)


def by_time(rounds: list[CastRound], total: int) -> list[TimeRow]:
    with_kind: Counter[tuple[int | None, str]] = Counter()
    smokes: Counter[int | None] = Counter()
    for r in rounds:
        cast = Counter((_bucket(c.t), utility_class(c.ability, c.slot)) for c in r.used)
        with_kind.update(cast.keys())
        smokes.update(at for (at, k), n in cast.items() if k == "smoke" and n >= SMOKES_TOGETHER)
    return [
        TimeRow(
            start=lo,
            end=hi,
            kind=kind,
            rounds_with=Share(count=with_kind[i, kind], total=total),
            rounds_two_plus=Share(count=smokes[i], total=total) if kind == "smoke" else None,
        )
        for i, (lo, hi) in enumerate(UTILITY_BUCKETS)
        for kind in TIME_KINDS
        if with_kind[i, kind]
    ]


def first_smoke(made: Iterable[Cast]) -> float | None:
    return min((c.t for c in made if rule_smoke(c.ability, c.slot)), default=None)


def smoke_by(rounds: list[CastRound], total: int) -> list[SmokeByRow]:
    first = [at for r in rounds if (at := first_smoke(r.used)) is not None]
    return [
        SmokeByRow(by_s=mark, rounds=Share(count=sum(at <= mark for at in first), total=total))
        for mark in SMOKE_BY
        if rounds
    ]
