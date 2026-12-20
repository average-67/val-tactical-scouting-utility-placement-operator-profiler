# Repeating habits come from split-half and next-event tests: docs/decisions.md, section 5.
# Additive counts let the league be computed as the total minus the team.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.core.order import ranked
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import HabitKey, Side
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection, CursorResult


SIDES = (Side.attacker, Side.defender)
# (team, window, map, side or "") -> (habit, "x" | "n") -> count; a comp count is ("comp", comp)
type Key = tuple[str, str, str, str]
type Counts = dict[Key, Counter[tuple[str, ...]]]


# `seen_x` and `seen_n` count games with positive numerator and denominator; merge sides for both.
def _read(found: CursorResult, out: Counts, names: tuple[HabitKey, ...]) -> None:
    both: dict[tuple[str, str, str, str, HabitKey], list[int]] = defaultdict(lambda: [0, 0])
    for team, window, m, side, game, *values in found:
        for name, raw_x, raw_n in zip(names, values[::2], values[1::2], strict=True):
            x, n = int(raw_x or 0), int(raw_n or 0)
            merged = both[team, window, m, game, name]
            merged[0] += x
            merged[1] += n
            for key in ((team, window, m), (team, window, ""), ("", window, m), ("", window, "")):
                out[*key, side or ""][name, "x"] += x
                out[*key, side or ""][name, "n"] += n
                out[*key, side or ""][name, "seen_x"] += x > 0
                out[*key, side or ""][name, "seen_n"] += n > 0
    # Pistol is counted on both sides, but each game must be counted only once.
    for (team, window, m, _, name), (x, n) in both.items():
        for key in ((team, window, m), (team, window, ""), ("", window, m), ("", window, "")):
            out[*key, "both"][name, "seen_x"] += x > 0
            out[*key, "both"][name, "seen_n"] += n > 0


# habit -> (team, game, map, side, x, n) over all games: the repeat tests split them by date
def per_game(conn: Connection) -> dict[HabitKey, list[tuple[str, str, str, str, int, int]]]:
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


def _rate(c: Counter[tuple[str, ...]], key: HabitKey) -> Share:
    return Share(count=c[key, "x"], total=c[key, "n"])


def seen_of(c: Counter, key: HabitKey) -> Share:
    return Share(count=c[key, "seen_x"], total=c[key, "seen_n"])


def _habit(
    key: HabitKey,
    side: Side | None,
    mine: Counter,
    league: Counter,
    seen: tuple[Counter, Counter] | None = None,
) -> Habit:
    own_seen = seen[0] if seen is not None else mine
    rate, league_rate = _rate(mine, key), _rate(league, key)
    return Habit(
        key=key,
        side=side,
        rate=rate,
        league=league_rate,
        seen=seen_of(own_seen, key),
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
        seen=rate,
        comp=top[0][0].split() if top else None,
    )


# how far the team's share is from the league's, 0..1; an empty count is no gap
def gap(h: Habit) -> float:
    if not h.rate.total or not h.league.total:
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
        out.append(_habit(HabitKey.operator_gun_buys, side, mine, league))
        out.append(_habit(HabitKey.utility_5, side, mine, league))
    mine, league = _sums(conn, team, window, map_name, "attacker")
    out += [_habit(k, Side.attacker, mine, league) for k in (HabitKey.post_plant, HabitKey.spacing)]
    both = [_sums(conn, team, window, map_name, side) for side in SIDES]
    mine, league = sum((m for m, _ in both), Counter()), sum((lg for _, lg in both), Counter())
    seen = _sums(conn, team, window, map_name, "both")  # the sides merged per game
    out += [_habit(k, None, mine, league, seen) for k in (HabitKey.pistol, HabitKey.light_buy)]
    if map_name:
        out.append(_comp(*_sums(conn, team, window, map_name, "")))
    # furthest from the league first; the order above breaks ties, so pace on attack leads
    return HabitsOut(habits=sorted(out, key=lambda h: -gap(h)))
