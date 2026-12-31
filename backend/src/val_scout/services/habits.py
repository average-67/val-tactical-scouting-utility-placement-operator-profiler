from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.core.order import ranked
from val_scout.core.rules import (
    EARLY,
    GUN_BUYS,
    LIGHT_LOADOUT,
    PLANT_EARLY,
    SEEN_MOST_MIN_TOTAL,
)
from val_scout.dao.reads.games import seats
from val_scout.dao.reads.rounds import deaths, early_casts, round_facts
from val_scout.dao.store import kept
from val_scout.schemas.enums import BuyKind, HabitKey, Side, Weapon
from val_scout.schemas.habits import Bonus, Habit, HabitsOut, Macro, SeenMost
from val_scout.services import money
from val_scout.services.slices import LINEUP, league, own
from val_scout.services.spots.picks import is_setup

if TYPE_CHECKING:
    from collections.abc import Iterator

    from val_scout.dao.reads.rounds import RoundFact
    from val_scout.dao.store import Store
    from val_scout.schemas.operator import OperatorOut
    from val_scout.schemas.spots import SpotsOut
    from val_scout.services.slices import Counted, Pair, Slice

PLANT_EARLY_KEY = "plant_early"
BOUGHT = (BuyKind.eco, BuyKind.half, BuyKind.full)

type Chance = tuple[str, int, int]
type HabitCount = tuple[str, str, bool]


def _on_attack(r: RoundFact) -> Iterator[Chance]:
    planted = r.planted_at is not None
    yield PLANT_EARLY_KEY, planted and r.planted_at < PLANT_EARLY, 1
    if planted:
        yield HabitKey.post_plant, r.won, 1
        yield HabitKey.spacing, r.attackers_far or 0, r.attackers_alive or 0


def _after_pistol(r: RoundFact, *, won: bool) -> Iterator[Chance]:
    if not won:
        if r.loadout is not None:
            yield HabitKey.light_buy, r.loadout >= LIGHT_LOADOUT, 1
        return
    for buy in BOUGHT:
        yield f"bonus_{buy}", r.buy == buy, r.buy is not None
    yield "bonus_won", r.won, 1


def _chances(r: RoundFact, before: RoundFact | None) -> Iterator[Chance]:
    if r.opening_at is not None:
        yield HabitKey.pace, r.opening_at < EARLY, 1
    if r.buy in GUN_BUYS:
        yield HabitKey.operator_gun_buys, Weapon.operator in r.weapons, 1
    if r.buy == BuyKind.pistol:
        yield HabitKey.pistol, r.won, 1
    if r.side == Side.attacker:
        yield from _on_attack(r)
    if before is not None and before.buy == BuyKind.pistol:
        yield from _after_pistol(r, won=before.won)


@kept
def counts(store: Store) -> Counted[HabitCount]:
    out: dict[Pair, Counter[HabitCount]] = {}
    grouped = {HabitKey.trade: deaths(store), HabitKey.utility_5: early_casts(store)}
    for pair, rounds in round_facts(store).items():
        counted = out[pair] = Counter()
        for number, r in rounds.items():
            for name, x, n in _chances(r, rounds.get(number - 1)):
                counted[r.side, name, True] += x
                counted[r.side, name, False] += n
        for name, found in grouped.items():
            for side, (x, n) in found.get(pair, {}).items():
                counted[side, name, True] += x
                counted[side, name, False] += n
    return out


@kept
def comps(store: Store) -> dict[Pair, str]:
    found = {pair: [s.agent for s in five if s.agent] for pair, five in seats(store).items()}
    return {pair: " ".join(sorted(five)) for pair, five in found.items() if len(five) == LINEUP}


@kept
def comp_counts(store: Store) -> Counted[str]:
    return {pair: Counter([comp]) for pair, comp in comps(store).items()}


def _rate(c: Counter[HabitCount], name: str, side: Side | None = None) -> Share:
    sides = (side,) if side else tuple(Side)
    return Share(
        count=sum(c[s, name, True] for s in sides), total=sum(c[s, name, False] for s in sides)
    )


def _habit(
    key: HabitKey,
    side: Side | None,
    mine: Counter[HabitCount],
    others: Counter[HabitCount] | None,
) -> Habit:
    return Habit(
        key=key,
        side=side,
        rate=_rate(mine, key, side),
        league=None if others is None else _rate(others, key, side),
        comp=None,
    )


def _comp(own_comps: Counter[str], others: Counter[str]) -> Habit:
    top = ranked(own_comps, 1)
    return Habit(
        key=HabitKey.comp,
        side=None,
        rate=Share(count=top[0][1] if top else 0, total=own_comps.total()),
        league=Share(count=max(others.values(), default=0), total=others.total()),
        comp=top[0][0].split() if top else None,
    )


def _bonus(mine: Counter[HabitCount], others: Counter[HabitCount]) -> Bonus:
    return Bonus(
        buys={k: _rate(mine, f"bonus_{k}") for k in BOUGHT},
        won=_rate(mine, "bonus_won"),
        league_buys={k: _rate(others, f"bonus_{k}") for k in BOUGHT},
        league_won=_rate(others, "bonus_won"),
    )


def gap(h: Habit) -> float:
    if h.league is None or not h.rate.total or not h.league.total:
        return 0.0
    return abs(h.rate.count / h.rate.total - h.league.count / h.league.total)


def build(store: Store, s: Slice) -> HabitsOut:
    mine, others = own(store, counts, s), league(store, counts, s)
    habits = [
        *(
            _habit(key, side, mine, others)
            for side in Side
            for key in (HabitKey.pace, HabitKey.trade)
        ),
        _habit(HabitKey.post_plant, Side.attacker, mine, others),
        _habit(HabitKey.spacing, Side.attacker, mine, others),
        _habit(HabitKey.pistol, None, mine, others),
        _habit(HabitKey.light_buy, None, mine, None),
    ]
    if s.map:
        habits.append(_comp(own(store, comp_counts, s), league(store, comp_counts, s)))
    return HabitsOut(
        habits=sorted(habits, key=lambda h: -gap(h)),
        bonus=_bonus(mine, others),
        macro=Macro(
            first_kill_before_20=_rate(mine, HabitKey.pace, Side.attacker),
            plant_before_40=_rate(mine, PLANT_EARLY_KEY, Side.attacker),
        ),
        money=money.build(store, s),
    )


SEEN_MOST = 6
SIDE_WORD = {Side.attacker: "attack", Side.defender: "defense"}


def seen_most(
    found: HabitsOut, spots: SpotsOut | None, operator: OperatorOut | None
) -> list[SeenMost]:
    lines: list[tuple[str, Share]] = []
    for h in found.habits:
        if h.key == HabitKey.pace and h.side:
            lines.append((f"First kill before 20 s on {SIDE_WORD[h.side]}", h.rate))
        elif h.key == HabitKey.comp:
            lines.append((f"Top comp: {' '.join(h.comp or [])}", h.rate))
    if found.bonus:
        lines.append(("Full buy after a won pistol", found.bonus.buys[BuyKind.full]))
    if found.macro:
        lines.append(("Plant before 40 s on attack", found.macro.plant_before_40))
    if operator:
        for side, held in operator.hold:
            lines.append((f"Operator held on {SIDE_WORD[Side(side)]}", held))
    for s in spots.spots if spots else []:
        place = s.callout or f"cell {s.cell}"
        setup = "Setup: " if is_setup(s.early.count, s.early.total) else ""
        lines.append((f"{setup}{s.agent} {s.ability} at {place}", s.rounds))
    top = sorted(
        (ln for ln in lines if ln[1].total >= SEEN_MOST_MIN_TOTAL),
        key=lambda ln: (-ln[1].count / ln[1].total, -ln[1].total, ln[0]),
    )
    return [SeenMost(label=label, rate=r) for label, r in top[:SEEN_MOST]]
