# Repeating habits come from split-half and next-event tests: docs/decisions.md, section 5.
# Additive counts let the league be computed as the total minus the team.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.order import ranked
from val_scout.core.rules import (
    LIGHT_RECENT_SERIES,
    LIGHT_RECENT_TEST,
    LIGHT_RECENT_WEIGHT,
    SHRINK,
    UTILITY_KEYS,
    habit_evidence,
    habit_test,
    strength_of,
    tested_side,
)
from val_scout.dao.build_reads import evaluation as evaluation_reads
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import HabitKey, Side, Strength, Unit
from val_scout.schemas.habits import Habit, HabitsOut, Recent
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Mapping

    from sqlalchemy import Connection, CursorResult

    from val_scout.schemas.reference import Evaluation

type Strengths = Mapping[tuple[HabitKey, Side | None], Strength]


SIDES = (Side.attacker, Side.defender)
# (team, window, map, side or "") -> (habit, "x" | "n") -> count; a comp count is ("comp", comp)
type Key = tuple[str, str, str, str]
type Counts = dict[Key, Counter[tuple[str, ...]]]
UNITS = {
    HabitKey.pace: Unit.rounds,
    HabitKey.trade: Unit.deaths,
    HabitKey.operator_gun_buys: Unit.rounds,
    HabitKey.post_plant: Unit.rounds,
    HabitKey.spacing: Unit.attackers,
    HabitKey.pistol: Unit.rounds,
    HabitKey.light_buy: Unit.rounds,
    HabitKey.utility_5: Unit.casts,
    HabitKey.utility_10: Unit.casts,
    HabitKey.first_cast: Unit.rounds,
}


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


# (team, window) -> the last series' light-buy rounds: x, n and the series in them
@per_run
@cache
def _last_series(conn: Connection) -> dict[tuple[str, str], tuple[int, int, int]]:
    u = rows.units(conn)
    series_of = dict(evaluation_reads.game_series(conn, u))
    at_of = {(game, team): at for team, game, at, _ in evaluation_reads.unit_games(conn, u)}
    played: dict[tuple[str, str, str], list] = {}
    for team, window, _, _, game, x, n in round_reads.light_buy_rows(conn, rows.kept(conn)):
        if (game, team) not in at_of or game not in series_of:
            continue
        cell = played.setdefault((team, window, series_of[game]), [at_of[game, team], 0, 0])
        cell[0] = min(cell[0], at_of[game, team])
        cell[1] += int(x or 0)
        cell[2] += int(n or 0)
    by_team: dict[tuple[str, str], list[tuple]] = defaultdict(list)
    for (team, window, sid), (at, x, n) in played.items():
        by_team[team, window].append((at, sid, x, n))
    return {
        key: (
            sum(x for *_, x, _ in last),
            sum(n for *_, n in last),
            len(last),
        )
        for key, found in by_team.items()
        for last in [sorted(found)[-LIGHT_RECENT_SERIES:]]
    }


def _recent(
    conn: Connection, team: str, window: str, habit: Habit, evidence: Evidence
) -> Recent | None:
    found = _last_series(conn).get((team, window))
    if found is None or habit.shrunk is None or not found[1]:
        return None
    x, n, series = found
    return Recent(
        evidence=evidence,
        test=LIGHT_RECENT_TEST,
        rate=Rate(x=x, n=n, unit=Unit.rounds),
        series=series,
        blend=round((x + LIGHT_RECENT_WEIGHT * habit.shrunk) / (n + LIGHT_RECENT_WEIGHT), 3),
    )


def _sums(conn: Connection, team: str, window: str, map_name: str | None, side: str) -> tuple:
    c, key = counts(conn), (window, map_name or "", side)
    at = (rows.league_window(conn, team, window), *key[1:])
    return c.get((team, *key), Counter()), c.get(("", *at), Counter()) - c.get(
        (team, *at), Counter()
    )


def _rate(c: Counter[tuple[str, ...]], key: HabitKey) -> Rate:
    return Rate(x=c[key, "x"], n=c[key, "n"], unit=UNITS[key])


def seen_of(c: Counter, key: HabitKey) -> Rate:
    return Rate(x=c[key, "seen_x"], n=c[key, "seen_n"], unit=Unit.maps)


# The team's share pulled towards the league's on the same window and map; null when either side
# has no rounds.
def _shrunk(key: HabitKey, side: Side | None, rate: Rate, league: Rate) -> float | None:
    if not rate.n or not league.n:
        return None
    k = SHRINK[key, side]
    return round((rate.x + k * league.x / league.n) / (rate.n + k), 3)


# each habit's strength is its held-out value put through the cutoffs (`val-scout evaluate`); a
# habit with no note is none
def strengths(evaluation: Evaluation) -> dict[tuple[HabitKey, Side | None], Strength]:
    return {
        (n.key, n.side): strength_of(n.statistic, n.value, n.low) for n in evaluation.habit_notes
    }


def strength(found: Strengths, key: HabitKey, side: Side | None) -> Strength:
    return found.get((key, tested_side(key, side)), Strength.none)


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
        shrunk=_shrunk(key, side, rate, league_rate),
        strength=Strength.none,  # `build` sets it from the evaluation
        seen=seen_of(own_seen, key),
        evidence=habit_evidence(key),
        test=habit_test(key, side),
        comp=None,
    )


# The league figure uses its own most played comp, not the team's.
def _comp(mine: Counter, league: Counter) -> Habit:
    def comps_of(c: Counter) -> dict[str, int]:
        return {k[1]: n for k, n in c.items() if k[0] == "comp"}

    own, others = comps_of(mine), comps_of(league)
    top = ranked(own, 1)
    rate = Rate(x=top[0][1] if top else 0, n=sum(own.values()), unit=Unit.maps)
    return Habit(
        key=HabitKey.comp,
        side=None,
        rate=rate,
        league=Rate(x=max(others.values(), default=0), n=sum(others.values()), unit=Unit.maps),
        shrunk=None,
        strength=Strength.none,
        seen=rate,
        evidence=habit_evidence(HabitKey.comp),
        test=habit_test(HabitKey.comp, None),
        comp=top[0][0].split() if top else None,
    )


# how far the team's share is from the league's, 0..1; an empty count is no gap
def gap(h: Habit) -> float:
    if not h.rate.n or not h.league.n:
        return 0.0
    return abs(h.rate.x / h.rate.n - h.league.x / h.league.n)


def build(
    conn: Connection,
    team: str,
    window: str,
    map_name: str | None = None,
    found: Strengths | None = None,
) -> HabitsOut:
    out: list[Habit] = []
    for side in SIDES:
        mine, league = _sums(conn, team, window, map_name, side)
        out += [_habit(k, side, mine, league) for k in (HabitKey.pace, HabitKey.trade)]
        out.append(_habit(HabitKey.operator_gun_buys, side, mine, league))
        out += [_habit(k, side, mine, league) for k in UTILITY_KEYS]
    mine, league = _sums(conn, team, window, map_name, "attacker")
    out += [_habit(k, Side.attacker, mine, league) for k in (HabitKey.post_plant, HabitKey.spacing)]
    both = [_sums(conn, team, window, map_name, side) for side in SIDES]
    mine, league = sum((m for m, _ in both), Counter()), sum((lg for _, lg in both), Counter())
    seen = _sums(conn, team, window, map_name, "both")  # the sides merged per game
    out += [_habit(k, None, mine, league, seen) for k in (HabitKey.pistol, HabitKey.light_buy)]
    if map_name:
        out.append(_comp(*_sums(conn, team, window, map_name, "")))
    given = found or {}
    out = [h.model_copy(update={"strength": strength(given, h.key, h.side)}) for h in out]
    # furthest from the league first; the order above breaks ties, so pace on attack leads
    return HabitsOut(habits=sorted(out, key=lambda h: -gap(h)))


# the last series blended into the light-buy habit of an all-maps page, marked by its test
def with_recent(
    conn: Connection, team: str, window: str, page: HabitsOut, evidence: Evidence
) -> HabitsOut:
    return HabitsOut(
        habits=[
            h.model_copy(update={"recent": _recent(conn, team, window, h, evidence)})
            if h.key == HabitKey.light_buy
            else h
            for h in page.habits
        ]
    )
