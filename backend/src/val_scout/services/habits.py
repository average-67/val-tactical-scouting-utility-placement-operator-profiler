# Repeating habits come from split-half and next-event tests: docs/decisions.md, section 5.
# Additive counts let the league be computed as the total minus the team.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.core.order import ranked
from val_scout.core.rules import SEEN_MOST_MIN_TOTAL
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import BuyKind, HabitKey, Side
from val_scout.schemas.habits import Bonus, Habit, HabitsOut, Macro, SeenMost
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection, CursorResult

    from val_scout.schemas.operator import OperatorOut
    from val_scout.schemas.spots import SpotsOut


SIDES = (Side.attacker, Side.defender)
# (team, window, map, side or "") -> (habit, "x" | "n") -> count; a comp count is ("comp", comp)
type Key = tuple[str, str, str, str]
type Counts = dict[Key, Counter[tuple[str, ...]]]


def _read(found: CursorResult, out: Counts, names: tuple[str, ...]) -> None:
    for team, window, m, side, _, *values in found:
        for name, raw_x, raw_n in zip(names, values[::2], values[1::2], strict=True):
            for key in ((team, window, m), (team, window, ""), ("", window, m), ("", window, "")):
                out[*key, side or ""][name, "x"] += int(raw_x or 0)
                out[*key, side or ""][name, "n"] += int(raw_n or 0)


# habit -> (team, game, map, side, x, n) over all games: the repeat tests split them by date
def per_game(conn: Connection) -> dict[str, list[tuple[str, str, str, str, int, int]]]:
    out = defaultdict(list)
    for names, found in round_reads.habit_rows(conn, rows.kept(conn), all_window=True):
        for team, _, m, side, game, *values in found:
            for name, x, n in zip(names, values[::2], values[1::2], strict=True):
                out[name].append((team, game, m, side, int(x or 0), int(n or 0)))
    return out


# Empty team or map keys denote totals; comps use an empty side.
@per_run
@cache
def counts(conn: Connection) -> Counts:
    out: Counts = defaultdict(Counter)
    k = rows.kept(conn)
    for names, found in round_reads.habit_rows(conn, k):
        _read(found, out, names)
    for team, window, m, comp, n in round_reads.comp_counts(conn, k):
        out[team, window, m, ""]["comp", comp] += n
        out[team, window, "", ""]["comp", comp] += n
        out["", window, m, ""]["comp", comp] += n
    return out


def _sums(conn: Connection, team: str, window: str, map_name: str | None, side: str) -> tuple:
    c, key = counts(conn), (window, map_name or "", side)
    at = (rows.league_window(conn, team, window), *key[1:])
    return c.get((team, *key), Counter()), c.get(("", *at), Counter()) - c.get(
        (team, *at), Counter()
    )


def _rate(c: Counter[tuple[str, ...]], key: str) -> Share:
    return Share(count=c[key, "x"], total=c[key, "n"])


def _habit(key: HabitKey, side: Side | None, mine: Counter, league: Counter | None) -> Habit:
    return Habit(
        key=key,
        side=side,
        rate=_rate(mine, key),
        league=_rate(league, key) if league is not None else None,
        comp=None,
    )


# The league figure uses its own most played comp, not the team's.
def _comp(mine: Counter, league: Counter) -> Habit:
    def comps_of(c: Counter) -> dict[str, int]:
        return {k[1]: n for k, n in c.items() if k[0] == "comp"}

    own, others = comps_of(mine), comps_of(league)
    top = ranked(own, 1)
    rate = Share(count=top[0][1] if top else 0, total=sum(own.values()))
    return Habit(
        key=HabitKey.comp,
        side=None,
        rate=rate,
        league=Share(count=max(others.values(), default=0), total=sum(others.values())),
        comp=top[0][0].split() if top else None,
    )


# round 2 (and 14) after a won pistol: what the team bought and whether it won, with the league
def _bonus(mine: Counter, league: Counter) -> Bonus:
    kinds = (BuyKind.eco, BuyKind.half, BuyKind.full)
    return Bonus(
        buys={k: _rate(mine, f"bonus_{k}") for k in kinds},
        won=_rate(mine, "bonus_won"),
        league_buys={k: _rate(league, f"bonus_{k}") for k in kinds},
        league_won=_rate(league, "bonus_won"),
    )


# how far the team's share is from the league's, 0..1; an empty count is no gap
def gap(h: Habit) -> float:
    if h.league is None or not h.rate.total or not h.league.total:
        return 0.0
    return abs(h.rate.count / h.rate.total - h.league.count / h.league.total)


def build(
    conn: Connection,
    team: str,
    window: str,
    map_name: str | None = None,
) -> HabitsOut:
    out: list[Habit] = []
    for side in SIDES:
        mine, league = _sums(conn, team, window, map_name, side)
        out += [_habit(k, side, mine, league) for k in (HabitKey.pace, HabitKey.trade)]
    mine, league = _sums(conn, team, window, map_name, "attacker")
    out += [_habit(k, Side.attacker, mine, league) for k in (HabitKey.post_plant, HabitKey.spacing)]
    both = [_sums(conn, team, window, map_name, side) for side in SIDES]
    mine, league = sum((m for m, _ in both), Counter()), sum((lg for _, lg in both), Counter())
    out.append(_habit(HabitKey.pistol, None, mine, league))
    out.append(_habit(HabitKey.light_buy, None, mine, None))  # a record: no league figure
    if map_name:
        out.append(_comp(*_sums(conn, team, window, map_name, "")))
    # furthest from the league first; the order above breaks ties, so pace on attack leads
    attack, _ = _sums(conn, team, window, map_name, "attacker")
    macro = Macro(
        first_kill_before_20=_rate(attack, HabitKey.pace),
        plant_before_40=_rate(attack, "plant_early"),
    )
    return HabitsOut(
        habits=sorted(out, key=lambda h: -gap(h)), bonus=_bonus(mine, league), macro=macro
    )


SEEN_MOST = 6
SIDE_WORD = {Side.attacker: "attack", Side.defender: "defense"}


# What the team did in the largest share of its rounds or maps, from answers already stored: its
# spots, its Operator holds and its habits. A record: nothing here is counted anew.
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
        lines.append((f"Setup: {s.agent} {s.ability} at {place}", s.rounds))
    top = sorted(
        (ln for ln in lines if ln[1].total >= SEEN_MOST_MIN_TOTAL),
        key=lambda ln: (-ln[1].count / ln[1].total, -ln[1].total, ln[0]),
    )
    return [SeenMost(label=label, count=r.count, total=r.total) for label, r in top[:SEEN_MOST]]
