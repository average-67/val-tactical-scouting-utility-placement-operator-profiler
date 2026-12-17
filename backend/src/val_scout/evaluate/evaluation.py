# The repeat tests behind the habit notes (docs/evaluation.md): each team's kept maps in date order,
# the first half earlier and the rest later; 95% intervals from a bootstrap over teams.

import statistics
from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.counters import FLAG_SHARE, MIN_ROUNDS
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.order import ranked
from val_scout.core.rules import (
    CAST_READ_ENDS,
    EARLY_CAST_SECONDS,
    ECONOMY_ACROSS_TEST,
    FLAG_AGENT_TEST,
    FLAG_HOLD_TEST,
    FOLLOW_LEAST,
    FOLLOW_SHRINK,
    HABIT_GAMES,
    HABIT_SHARE,
    HOLDER_AGENT_TEST,
    LIGHT_RECENT_TEST,
    OPERATOR_WINDOWS_TEST,
    OUTLAW_HOLDER_AGENT_TEST,
    PACE_ACROSS_TEST,
    SETUP_T,
    SITE_LEAST,
    SITE_PRIOR,
    SITE_READ_CASTS_TEST,
    SPOT_PLACEABLE_TEST,
    SPOT_PLAYER_TEST,
    SPOTS_OWN_ACROSS_TEST,
    SPOTS_STANDARD_ACROSS_TEST,
    STANDARD_SHARE,
    UTILITY_EARLY_5_TEST,
    habit_evidence,
    shrink_of,
)
from val_scout.core.windows import ALL
from val_scout.dao.build_pool import per_map
from val_scout.dao.build_reads import evaluation as evaluation_reads
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.build_reads import vetoes as veto_reads
from val_scout.evaluate import (
    aim,
    event_holdout,
    flags,
    holder,
    player_holdout,
    protect,
    recent,
    review,
    site_holdout,
    spots_player,
    traits,
    win_chance,
)
from val_scout.evaluate.bootstrap import Found, resampled, share_gain
from val_scout.evaluate.family import settle
from val_scout.evaluate.veto_holdout import holdout
from val_scout.schemas.enums import HabitKey, HabitTest, Side, Unit, Weapon
from val_scout.schemas.reference import (
    Evaluation,
    FeatureNote,
    HabitNote,
    RepeatNote,
)
from val_scout.services import habits, rows, site_read
from val_scout.services.ledger import Ledger
from val_scout.services.operator import timing as operator_timing
from val_scout.services.spots import build as spots
from val_scout.services.spots.cluster import UTILITY_RADIUS, AbilityPoint, candidates, spot_hits
from val_scout.services.spots.shares import shares

if TYPE_CHECKING:
    from collections.abc import Hashable, Iterable, Mapping
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

EVALUATION_VERSION = 23  # part of the cache file name in jobs.py
LIGHT_LEAST = 4  # earlier rounds a team needs before its own light-buy rate forecasts
FLAG_HOLD_LABEL = (
    "Operator hold flag: a side the team held an Operator on in 30%+ of 8+ earlier rounds, its "
    "hold share at the next event against the league's on that side (rounds)"
)
FLAG_AGENT_LABEL = (
    "Operator agent flag: an agent whose players held 30%+ of 8+ earlier Operator rounds, its "
    "share of the team's Operator rounds at the next event against the league's (rounds)"
)
ACROSS_LEAST = 20  # earlier rounds a team needs before its own rate forecasts an event
ECONOMY_PRIOR = 100  # rounds of the league's rate in a team's round win rate on one buy
PACE_ACROSS_LABEL = (
    "pace on attack, forecast event by event from the games before the event: the team's rate "
    "shrunk with the served k against the league's, Brier skill over rounds (teams with "
    f"{ACROSS_LEAST}+ earlier rounds)"
)
ECONOMY_ACROSS_LABEL = (
    "round win rate by buy kind, forecast event by event from the games before the event: "
    "the team's rate on the buy shrunk with 100 rounds against the league's on it, Brier skill "
    f"over rounds (team and buy with {ACROSS_LEAST}+ earlier rounds)"
)
EARLY_LEAST = 50  # earlier casts a team-side needs before its own share forecasts an event
WINDOW_LEAST = 8  # earlier rounds a team needs on a map and window before its own rate forecasts
LEAST = 60  # units of the habit in each half: a team with fewer is left out of a correlation

type Half = tuple[int, int]  # x, n
type Shares = tuple[int, int, int, int]  # team x, n; baseline x, n
SIDES = (Side.attacker, Side.defender)


def later_games(found: Iterable[tuple[str, str, datetime]]) -> set[tuple[str, str]]:
    by_team: dict[str, list[tuple[datetime, str]]] = defaultdict(list)
    for team, game, at in found:
        by_team[team].append((at, game))
    out = set()
    for team, games in by_team.items():
        games.sort()
        out.update((team, game) for _, game in games[len(games) // 2 :])
    return out


def _spearman(pairs: list[tuple[float, float]]) -> float | None:
    if len(pairs) < 3:  # noqa: PLR2004 - two points always rank +1 or -1
        return None
    try:
        return statistics.correlation(*map(list, zip(*pairs, strict=True)), method="ranked")
    except statistics.StatisticsError:  # every team the same in a half
        return None


# The team's earlier rate, shrunk towards the league's earlier rate with `prior` pseudo-units (the
# habit's k as served), against its later rate.
def correlation[K: str](
    halves: Mapping[K, tuple[Half, Half]], least: int = LEAST, prior: int = 0
) -> Found:
    league_x = sum(a[0] for a, _ in halves.values())
    league_n = sum(a[1] for a, _ in halves.values())
    rate = league_x / league_n if league_n else 0.0
    pairs = {
        team: ((xa + prior * rate) / (na + prior), xb / nb)
        for team, ((xa, na), (xb, nb)) in halves.items()
        if na >= least and nb >= least
    }
    return resampled(pairs, _spearman)


def _brier(p: float, x: int, n: int) -> float:
    return x * (1 - p) ** 2 + (n - x) * p * p


# Skill of the team's earlier rate, shrunk towards the league's earlier rate for the same cell,
# against the league rate alone, over every later round.
def brier_skill[K: str, C: Hashable](
    cells: Mapping[K, Mapping[C, tuple[Half, Half]]], prior: int
) -> Found:
    league: dict[C, Counter[str]] = defaultdict(Counter)
    for found in cells.values():
        for cell, ((x, n), _) in found.items():
            league[cell].update(x=x, n=n)
    scores = {}
    for team, found in cells.items():
        own = base = 0.0
        for cell, ((xa, na), (xb, nb)) in found.items():
            if not nb or not league[cell]["n"]:
                continue
            rate = league[cell]["x"] / league[cell]["n"]
            own += _brier((xa + prior * rate) / (na + prior), xb, nb)
            base += _brier(rate, xb, nb)
        if base:
            scores[team] = (own, base)

    def skill(pairs: list[tuple[float, float]]) -> float:
        return 1 - sum(o for o, _ in pairs) / sum(b for _, b in pairs)

    return resampled(scores, skill)


def _halves(found: Iterable[tuple], later: set[tuple[str, str]]) -> dict:
    out: dict[str, list[list[int]]] = defaultdict(lambda: [[0, 0], [0, 0]])
    for team, game, _, _, x, n in found:
        half = out[team][(team, game) in later]
        half[0] += x
        half[1] += n
    return {t: (tuple(a), tuple(b)) for t, (a, b) in out.items()}


def _cells(found: Iterable[tuple], later: set[tuple[str, str]]) -> dict:
    out: dict = defaultdict(lambda: defaultdict(lambda: [[0, 0], [0, 0]]))
    for team, game, m, side, x, n in found:
        half = out[team][m, side][(team, game) in later]
        half[0] += x
        half[1] += n
    return {t: {c: (tuple(a), tuple(b)) for c, (a, b) in cs.items()} for t, cs in out.items()}


# The later map uses the team's most played earlier comp on that map; the baseline is the league's.
def _comps(conn: Connection, later: set[tuple[str, str]]) -> dict[str, Shares]:
    found = evaluation_reads.unit_comps(conn, rows.units(conn))
    team_top: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    league_top: dict[str, Counter[str]] = defaultdict(Counter)
    for team, game, m, comp in found:
        if (team, game) not in later:
            team_top[team, m][comp] += 1
            league_top[m][comp] += 1
    out: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    for team, game, m, comp in found:
        if (team, game) in later and team_top[team, m]:
            s = out[team]
            s[0] += comp == ranked(team_top[team, m], 1)[0][0]
            s[2] += comp == ranked(league_top[m], 1)[0][0]
            s[1] += 1
            s[3] += 1
    return {t: (s[0], s[1], s[2], s[3]) for t, s in out.items()}


# Within one event, the team's most frequent earlier first ban against the league's in the event.
def _first_bans(conn: Connection) -> tuple[dict[str, Shares], dict[str, set[str]]]:
    u = rows.units(conn)
    first: dict[tuple[str, str], str] = {}
    for sid, team, m in veto_reads.ban_steps(conn):
        first.setdefault((sid, team), m)
    by_event: dict[tuple[str, str], list[str]] = defaultdict(list)
    for team, event, _, sid in veto_reads.event_series(conn, u):
        if (sid, team) in first:
            by_event[team, event].append(sid)
    league: dict[str, Counter[str]] = defaultdict(Counter)
    for (team, event), sids in by_event.items():
        league[event].update(first[sid, team] for sid in sids[: len(sids) // 2])
    out: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    series: dict[str, set[str]] = defaultdict(set)
    for (team, event), sids in by_event.items():
        cut = len(sids) // 2
        if not cut:
            continue
        top = ranked(Counter(first[sid, team] for sid in sids[:cut]), 1)[0][0]
        league_top = ranked(league[event], 1)[0][0]
        series[team].update(sids)
        for sid in sids[cut:]:
            s = out[team]
            s[0] += first[sid, team] == top
            s[2] += first[sid, team] == league_top
            s[1] += 1
            s[3] += 1
    return {t: (s[0], s[1], s[2], s[3]) for t, s in out.items()}, series


# A team's setup spots from its earlier maps, by the share of earlier maps they were seen in: a
# later map with the agent counts when the team casts there again; the baseline is every other
# team's maps with that agent on that map and side.
def _spots(by_map: Iterable[tuple[dict, dict]]) -> tuple[dict, dict]:
    own: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    standard: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    for found in by_map:
        for total, part in ((own, found[0]), (standard, found[1])):
            for team, counts in part.items():
                total[team] = [a + b for a, b in zip(total[team], counts, strict=True)]
    return own, standard


# both spot tests of one map in one job: the map's casts are read and placed once
def _spots_of_map(
    conn: Connection,
    m: str,
    context: tuple[set[tuple[str, str]], set[tuple[str, str]], list[player_holdout.Played]],
) -> tuple[tuple[dict, dict], tuple[dict, dict], tuple[spots_player.Counts, spots_player.Maps]]:
    later, latest, played = context
    p = spots.place(conn, ALL, m)
    return (
        _team_spots_of_map(p, later),
        _team_spots_of_map(p, latest),
        spots_player.of_map(conn, m, played),
    )


# one map's counts, to be added over the maps
def _team_spots_of_map(p: spots.Place, later: set[tuple[str, str]]) -> tuple[dict, dict]:
    own: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    standard: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    radius = UTILITY_RADIUS
    for side in SIDES:
        on_side = [c for c in p.casts if c.side == side and c.t is not None and c.t < SETUP_T]
        base = [b for b in p.base if b.side == side]
        for team in sorted({c.team_id for c in on_side}):
            before = [c for c in on_side if c.team_id == team and (team, c.game_id) not in later]
            after = [c for c in on_side if c.team_id == team and (team, c.game_id) in later]
            found = candidates(before) if after else []
            if not found:
                continue
            at = [AbilityPoint(c["ability"], c["x"], c["y"]) for c in found]
            agents = [c["agent"] for c in found]
            earlier_base = [b for b in base if b.team_id == team and (team, b.game_id) not in later]
            earlier = shares(agents, spot_hits(before, at, radius), earlier_base)
            chosen = []
            for i, s in enumerate(earlier):
                x, n = s["games"]["x"], s["games"]["n"]
                if n and x >= HABIT_GAMES and x / n >= HABIT_SHARE:
                    chosen.append((i, own))
                elif n and x / n < STANDARD_SHARE:
                    chosen.append((i, standard))
            if not chosen:
                continue
            sub_at, sub_agents = [at[i] for i, _ in chosen], [agents[i] for i, _ in chosen]
            later_base = [b for b in base if b.team_id == team and (team, b.game_id) in later]
            then = shares(sub_agents, spot_hits(after, sub_at, radius), later_base)
            others = shares(
                sub_agents,
                spot_hits((c for c in on_side if c.team_id != team), sub_at, radius),
                [b for b in base if b.team_id != team],
            )
            for (_, into), mine, theirs in zip(chosen, then, others, strict=True):
                s = into[team]
                s[0] += mine["games"]["x"]
                s[1] += mine["games"]["n"]
                s[2] += theirs["games"]["x"]
                s[3] += theirs["games"]["n"]
    return dict(own), dict(standard)


def _note(
    found: Found, test: HabitTest, games: dict[str, set[str]], unit: Unit = Unit.maps
) -> RepeatNote:
    x, n, bx, bn = found.counts or (0, 0, 0, 0)
    return RepeatNote(
        hit=Rate(x=x, n=n, unit=unit) if n else None,
        league=Rate(x=bx, n=bn, unit=unit) if bn else None,
        statistic=test,
        maps=len(set().union(*(games.get(t, set()) for t in found.teams))),
        teams=len(found.teams),
        value=found.value,
        low=found.low,
        high=found.high,
        baseline=found.baseline,
    )


def _tested(tested: player_holdout.Tested, unit: Unit) -> RepeatNote:
    note = _note(tested.found, HabitTest.share_gain, {}, unit)
    return note.model_copy(update={"maps": tested.games, "teams": 0})  # series are the clusters


# the served player tier, held out by event: one note per test key
def _player_spots(
    found_by_map: Iterable[tuple[spots_player.Counts, spots_player.Maps]],
) -> dict[str, RepeatNote]:
    counts: dict[str, dict[str, list[int]]] = defaultdict(dict)
    maps: dict[str, set[str]] = defaultdict(set)
    for found, seen in found_by_map:
        for test, by_series in found.items():
            for series, row in by_series.items():
                total = counts[test].setdefault(series, [0, 0, 0, 0])
                counts[test][series] = [a + b for a, b in zip(total, row, strict=True)]
        for test, games in seen.items():
            maps[test] |= games
    return {
        test: _tested(player_holdout.Tested(share_gain(counts[test]), len(maps[test])), Unit.maps)
        for test in (SPOT_PLAYER_TEST, SPOT_PLACEABLE_TEST)
    }


# the served light-buy rule held out by event (evaluate/event_holdout.py), the unit a team
def _light_buy(conn: Connection, u: Subquery, per_game: Mapping) -> RepeatNote:
    counts: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0, 0])
    for team, game, _, _, x, n in per_game[HabitKey.light_buy]:
        counts[team, game][0] += x
        counts[team, game][1] += n
    rows_ = [
        event_holdout.Row(game, series, event, at, team, "", *counts[team, game])
        for game, team, series, event, at in evaluation_reads.team_games(conn, u)
        if (team, game) in counts
    ]
    return event_holdout.holdout(rows_, shrink_of(HabitKey.light_buy), LIGHT_LEAST, Unit.rounds)


# the served follow-up rate per player and ability, held out by event; the cell is the ability
def _follow_up(conn: Connection, u: Subquery) -> RepeatNote:
    info = {(g, t): (s, e, at) for g, t, s, e, at in evaluation_reads.team_games(conn, u)}
    rows_ = [
        event_holdout.Row(game, *info[game, team], f"{player}/{ability}", ability, int(x or 0), n)
        for game, team, player, ability, x, n in round_reads.follow_up_games(conn, u)
        if (game, team) in info
    ]
    return event_holdout.holdout(rows_, FOLLOW_SHRINK, FOLLOW_LEAST, Unit.casts)


# the served site read held out by event (evaluate/site_holdout.py): the read for each plant round
SITE_CASTS_LABEL = (
    "the team's own plant site split in the cell of its casts before 5, 10 and 15 s (the area most "
    "casts are nearest, 3 or more), against the league's split in the same cell, event by event"
)


def _site_rows(conn: Connection, u: Subquery, maps: Iterable[str]) -> list[site_holdout.Row]:
    info = {(g, t): (s, e, at) for g, t, s, e, at in evaluation_reads.team_games(conn, u)}
    return [
        site_holdout.Row(game, *info[game, team], team, m, r.end, r.area, r.site)
        for m in sorted(set(maps))
        for (game, team), reads in site_read.reads(conn, m).items()
        if (game, team) in info
        for r in reads
    ]


def _site_read(
    rows_: list[site_holdout.Row],
) -> tuple[RepeatNote, RepeatNote, RepeatNote]:
    return site_holdout.holdout(
        [r for r in rows_ if r.end not in CAST_READ_ENDS], SITE_PRIOR, SITE_LEAST
    )


# the early read from casts (5, 10 and 15 s): the team's own cell split against the league's split
# in the same cell, the best simple read the app could show instead (the plain split is not)
def _site_read_casts(rows_: list[site_holdout.Row]) -> FeatureNote:
    league, _, _ = site_holdout.holdout(
        [r for r in rows_ if r.end in CAST_READ_ENDS], SITE_PRIOR, SITE_LEAST
    )
    return FeatureNote(
        key=SITE_READ_CASTS_TEST,
        label=SITE_CASTS_LABEL,
        statistic=league.statistic,
        maps=league.maps,
        teams=0,
        value=league.value,
        low=league.low,
        high=league.high,
        baseline=None,
        p=None,
        evidence=Evidence.untested
        if league.value is None
        else Evidence.repeats
        if league.low is not None and league.low > 0
        else Evidence.history,
        hit=league.hit,
        league=league.league,
    )


def _protect(conn: Connection, u: Subquery) -> list[FeatureNote]:
    results = [protect.Result(*r) for r in evaluation_reads.unit_results(conn, u)]
    steps = [protect.Step(*r) for r in veto_reads.steps(conn)]
    return settle(protect.holdout(results, steps))


def _traits(conn: Connection, u: Subquery) -> list[FeatureNote]:
    found = [traits.PlayerEvent(*r) for r in evaluation_reads.player_events(conn, u)]
    return settle([traits.test(found)])


def _flags(conn: Connection, u: Subquery) -> list[FeatureNote]:
    info = {(g, t): (s, e, at) for g, t, s, e, at in evaluation_reads.team_games(conn, u)}
    hold = [
        flags.Game(game, *info[game, team], team, side, n, {"held": int(held or 0)})
        for game, team, side, n, held in evaluation_reads.hold_games(conn, u, Weapon.operator)
        if (game, team) in info
    ]
    agents: dict[tuple[str, str], dict[str, int]] = defaultdict(dict)
    for game, team, agent, n in evaluation_reads.holder_agent_games(conn, u, Weapon.operator):
        agents[game, team][agent] = n
    by_agent = [
        flags.Game(game, *info[game, team], team, "", sum(found.values()), found)
        for (game, team), found in agents.items()
        if (game, team) in info
    ]
    return settle(
        [
            flags.later_use(hold, FLAG_SHARE, MIN_ROUNDS, FLAG_HOLD_TEST, FLAG_HOLD_LABEL),
            flags.later_use(by_agent, FLAG_SHARE, MIN_ROUNDS, FLAG_AGENT_TEST, FLAG_AGENT_LABEL),
        ]
    )


def _feature(note: RepeatNote, key: str, label: str) -> FeatureNote:
    return FeatureNote(**note.model_dump(), key=key, label=label, evidence=Evidence.untested)


# habits the served answers count, forecast event by event from the games before the event
def _across_events(conn: Connection, u: Subquery, per_game: Mapping) -> list[FeatureNote]:
    info = {(g, t): (s, e, at) for g, t, s, e, at in evaluation_reads.team_games(conn, u)}
    pace: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0, 0])
    for team, game, _, side, x, n in per_game[HabitKey.pace]:
        if side == Side.attacker:
            pace[team, game][0] += x
            pace[team, game][1] += n
    pace_rows = [
        event_holdout.Row(game, *info[game, team], team, "", *counts)
        for (team, game), counts in pace.items()
        if (game, team) in info
    ]
    buys = [
        event_holdout.Row(game, *info[game, team], f"{team}/{buy}", buy, int(won or 0), n)
        for game, team, buy, won, n in evaluation_reads.buy_games(conn, u)
        if (game, team) in info
    ]
    notes = [
        _feature(
            event_holdout.holdout(
                pace_rows, shrink_of(HabitKey.pace, Side.attacker), ACROSS_LEAST, Unit.rounds
            ),
            PACE_ACROSS_TEST,
            PACE_ACROSS_LABEL,
        ),
        _feature(
            event_holdout.holdout(buys, ECONOMY_PRIOR, ACROSS_LEAST, Unit.rounds),
            ECONOMY_ACROSS_TEST,
            ECONOMY_ACROSS_LABEL,
        ),
    ]
    return settle(notes)


def _labelled(notes: list[tuple[RepeatNote, str]], labels: dict[str, str]) -> list[FeatureNote]:
    return settle([_feature(note, key, labels[key]) for note, key in notes])


LEFTOVER_LABELS = {
    LIGHT_RECENT_TEST: "light buy after a lost pistol: the team's last 3 series blended (10 rounds "
    "of its shrunk rate) against its shrunk rate, series by series, Brier skill over rounds",
    OPERATOR_WINDOWS_TEST: "Operator on defense, forward or held back in each 20 s window: the "
    "team's rate on the map shrunk with 100 rounds against the league's, forecast event by event, "
    f"Brier skill over rounds (team, map and window with {WINDOW_LEAST}+ earlier rounds)",
    UTILITY_EARLY_5_TEST: "share of a team-side's casts in the first 5 s after the buy phase, "
    "forecast event by event, Brier skill over casts",
    SPOTS_OWN_ACROSS_TEST: "setup spots from the earlier events, seen again at the team's latest "
    "event, against the league's rate of the same spots (share gain)",
    SPOTS_STANDARD_ACROSS_TEST: "the league's standard spots from the team's earlier events, seen "
    "again at its latest event, against the league's rate (share gain)",
    HOLDER_AGENT_TEST: "Operator holder named by agent: of the players in the team's latest "
    "earlier map, the one whose agent the league holds it on most, against the one who held it "
    "most, event by event, hits on maps where the team held it",
    OUTLAW_HOLDER_AGENT_TEST: "Outlaw holder named by agent, the same",
}


def _light_recent(conn: Connection, u: Subquery, per_game: Mapping) -> RepeatNote:
    counts: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0, 0])
    for team, game, _, _, x, n in per_game[HabitKey.light_buy]:
        counts[team, game][0] += x
        counts[team, game][1] += n
    by_series: dict[tuple[str, str], list] = {}
    for game, team, series, _, at in evaluation_reads.team_games(conn, u):
        if (team, game) not in counts:
            continue
        cell = by_series.setdefault((team, series), [at, 0, 0])
        cell[0] = min(cell[0], at)
        cell[1] += counts[team, game][0]
        cell[2] += counts[team, game][1]
    played = [recent.Played(t, s, at, x, n) for (t, s), (at, x, n) in by_series.items()]
    return recent.holdout(played, shrink_of(HabitKey.light_buy), LIGHT_LEAST)


# the served Operator windows (services/operator/timing.py): a team's forward share per map and
# 20 s window, shrunk towards the league's on the same map and window, held out by event
def _operator_windows(conn: Connection, u: Subquery) -> RepeatNote:
    info = {(g, t): (s, e, at) for g, t, s, e, at in evaluation_reads.team_games(conn, u)}
    found = []
    for m in sorted({m for *_, m in evaluation_reads.unit_games(conn, u)}):
        for (team, game, i), (x, n) in operator_timing.game_stances(conn, m).items():
            if (game, team) in info:
                found.append(
                    event_holdout.Row(game, *info[game, team], f"{team}/{m}/{i}", f"{m}/{i}", x, n)
                )
    return event_holdout.holdout(found, ECONOMY_PRIOR, WINDOW_LEAST, Unit.rounds)


def _utility_timing(conn: Connection, u: Subquery) -> RepeatNote:
    info = {(g, t): (s, e, at) for g, t, s, e, at in evaluation_reads.team_games(conn, u)}
    found = [
        event_holdout.Row(game, *info[game, team], f"{team}/{side}", side, int(x or 0), n)
        for game, team, side, x, n in evaluation_reads.early_casts(conn, u, EARLY_CAST_SECONDS)
        if (game, team) in info
    ]
    return event_holdout.holdout(found, ECONOMY_PRIOR, EARLY_LEAST, Unit.casts)


def _latest_event(conn: Connection, u: Subquery) -> set[tuple[str, str]]:
    latest: dict[str, tuple[datetime, str]] = {}
    for _, team, _, event, at in evaluation_reads.team_games(conn, u):
        latest[team] = max(latest.get(team, (at, event)), (at, event))
    return {
        (team, game)
        for game, team, _, event, _ in evaluation_reads.team_games(conn, u)
        if latest[team][1] == event
    }


def _holder_agent(conn: Connection, u: Subquery) -> list[tuple[RepeatNote, str]]:
    info = {(g, t): (s, e, at) for g, t, s, e, at in evaluation_reads.team_games(conn, u)}
    out = []
    for weapon, key in (
        (Weapon.operator, HOLDER_AGENT_TEST),
        (Weapon.outlaw, OUTLAW_HOLDER_AGENT_TEST),
    ):
        played: dict[tuple[str, str], dict[str, tuple[str, int]]] = defaultdict(dict)
        agents: dict[tuple[str, str], dict[str, list[int]]] = defaultdict(dict)
        for game, team, player, agent, rounds, held in evaluation_reads.agent_rounds(
            conn, u, weapon
        ):
            played[game, team][player] = (agent, int(held or 0))
            cell = agents[game, team].setdefault(agent, [0, 0])
            cell[0] += rounds
            cell[1] += int(held or 0)
        games = [
            holder.Game(
                game,
                *info[game, team],
                team,
                {a: (r, h) for a, (r, h) in found.items()},
                played[game, team],
            )
            for (game, team), found in agents.items()
            if (game, team) in info
        ]
        out.append((holder.holdout(games), key))
    return out


def _leftovers(
    conn: Connection,
    u: Subquery,
    per_game: Mapping,
    games: dict[str, set[str]],
    across: tuple[dict, dict],
) -> list[FeatureNote]:
    own, standard = across
    gains = [share_gain(own), share_gain(standard)]
    notes = [
        (_light_recent(conn, u, per_game), LIGHT_RECENT_TEST),
        (_operator_windows(conn, u), OPERATOR_WINDOWS_TEST),
        (_utility_timing(conn, u), UTILITY_EARLY_5_TEST),
        (
            _note(gains[0], HabitTest.share_gain, games).model_copy(update={"p": gains[0].p}),
            SPOTS_OWN_ACROSS_TEST,
        ),
        (
            _note(gains[1], HabitTest.share_gain, games).model_copy(update={"p": gains[1].p}),
            SPOTS_STANDARD_ACROSS_TEST,
        ),
        *_holder_agent(conn, u),
    ]
    return _labelled(notes, LEFTOVER_LABELS)


def _habit(key: HabitKey, side: Side | None, note: RepeatNote) -> HabitNote:
    return HabitNote(key=key, side=side, evidence=habit_evidence(key), **note.model_dump())


def evaluate(conn: Connection, workers: int = 1) -> Evaluation:
    u = rows.units(conn)
    units = evaluation_reads.unit_games(conn, u)
    later = later_games((t, g, at) for t, g, at, _ in units)
    games: dict[str, set[str]] = defaultdict(set)
    for team, game, _, _ in units:
        games[team].add(game)
    per_game = habits.per_game(conn)

    def halves(key: HabitKey, side: Side | None = None) -> HabitNote:
        found = [r for r in per_game[key] if side is None or r[3] == side]
        found_halves = _halves(found, later)
        note = _note(
            correlation(found_halves, prior=shrink_of(key, side)), HabitTest.correlation, games
        )
        return _habit(key, side, note)

    def skill(key: HabitKey) -> HabitNote:
        note = _note(
            brier_skill(_cells(per_game[key], later), shrink_of(key)),
            HabitTest.brier_skill,
            games,
        )
        return _habit(key, None, note)

    comp = _note(share_gain(_comps(conn, later)), HabitTest.share_gain, games)
    notes = [
        halves(HabitKey.pace, Side.attacker),
        halves(HabitKey.pace, Side.defender),
        halves(HabitKey.trade),
        skill(HabitKey.operator_gun_buys),
        halves(HabitKey.post_plant, Side.attacker),
        halves(HabitKey.spacing, Side.attacker),
        skill(HabitKey.pistol),
        _habit(HabitKey.comp, None, comp),
        _habit(HabitKey.light_buy, None, _light_buy(conn, u, per_game)),
    ]
    bans, series = _first_bans(conn)
    series_games: dict[str, set[str]] = defaultdict(set)
    sid_of = dict(evaluation_reads.game_series(conn, u))
    for team, sids in series.items():
        series_games[team] = {g for g in games[team] if sid_of.get(g) in sids}
    played = player_holdout.from_rows(evaluation_reads.player_maps(conn, u))
    done = per_map(
        conn,
        Counter(m for *_, m in units),
        _spots_of_map,
        (later, _latest_event(conn, u), played),
        workers,
    ).values()
    own, standard = _spots(found[0] for found in done)
    across = _spots(found[1] for found in done)
    player_spots = _player_spots(found[2] for found in done)
    site_rows = _site_rows(conn, u, (m for *_, m in units))
    read, read_plain, read_league = _site_read(site_rows)
    win_note, under_note, win_bands = win_chance.run(conn)
    vetoed, replay = holdout(conn)
    return Evaluation(
        features=[
            win_note,
            under_note,
            _site_read_casts(site_rows),
            *_protect(conn, u),
            *review.holdout(Ledger(conn, u)),
            *aim.holdout(conn, u),
            *_traits(conn, u),
            *_flags(conn, u),
            *_across_events(conn, u, per_game),
            *_leftovers(conn, u, per_game, games, across),
        ],
        win_bands=win_bands,
        habit_notes=notes,
        site_read=read,
        site_read_plain=read_plain,
        site_read_league=read_league,
        follow_up=_follow_up(conn, u),
        operator_curve=[
            Rate(x=x, n=n, unit=Unit.rounds) for x, n in operator_timing.league_curve(conn)
        ],
        agent_pool=_tested(player_holdout.pool_test(played), Unit.maps),
        spots_player=player_spots[SPOT_PLAYER_TEST],
        spots_player_placeable=player_spots[SPOT_PLACEABLE_TEST],
        spots_own=_note(share_gain(own), HabitTest.share_gain, games),
        spots_standard=_note(share_gain(standard), HabitTest.share_gain, games),
        first_ban=_note(share_gain(bans), HabitTest.share_gain, series_games, Unit.series),
        veto_holdout=vetoed,
        replay=replay,
    )
