# The repeat tests behind the habit notes (docs/evaluation.md): each team's kept maps in date order,
# the first half earlier and the rest later; 95% intervals from a bootstrap over teams.

import statistics
from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from sqlalchemy import and_, select

from val_scout.core.evidence import Rate
from val_scout.core.order import ranked
from val_scout.core.rules import HABIT_GAMES, HABIT_SHARE, HISTORY_ONLY, SETUP_T, STANDARD_SHARE
from val_scout.core.windows import ALL
from val_scout.dao.build_schema import comps, series_team, vetoes
from val_scout.export.bootstrap import DRAWS, SEED, Found, resampled, share_gain
from val_scout.export.pool import per_map
from val_scout.export.veto_holdout import holdout
from val_scout.schemas.enums import HabitKey, HabitTest, Side, Unit, VetoAction, VetoWindow
from val_scout.schemas.reference import (
    Evaluation,
    HabitNote,
    RepeatNote,
    VetoHoldoutNote,
    VetoScoreNote,
    VetoWindowNote,
)
from val_scout.services import habits, rows, spots
from val_scout.services.spot_cluster import UTILITY_RADIUS, AbilityPoint, candidates, spot_hits
from val_scout.services.spot_shares import shares

if TYPE_CHECKING:
    from collections.abc import Callable, Hashable, Iterable, Mapping
    from datetime import datetime

    from sqlalchemy import Connection

EVALUATION_VERSION = 3  # part of the cache file name in jobs.py
LEAST = 60  # units of the habit in each half: a team with fewer is left out of a correlation
PRIOR = 30  # rounds: a team's earlier rate is shrunk towards the league's before it forecasts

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


def correlation[K: str](halves: Mapping[K, tuple[Half, Half]], least: int = LEAST) -> Found:
    pairs = {
        team: (xa / na, xb / nb)
        for team, ((xa, na), (xb, nb)) in halves.items()
        if na >= least and nb >= least
    }
    return resampled(pairs, _spearman)


def _brier(p: float, x: int, n: int) -> float:
    return x * (1 - p) ** 2 + (n - x) * p * p


# Skill of the team's earlier rate, shrunk towards the league's earlier rate for the same cell,
# against the league rate alone, over every later round.
def brier_skill[K: str, C: Hashable](
    cells: Mapping[K, Mapping[C, tuple[Half, Half]]], prior: int = PRIOR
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
    u, c = rows.units(conn), comps.c
    query = (
        select(u.c.team_id, u.c.game_id, u.c.map, c.comp)
        .join_from(comps, u, and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id))
        .order_by(u.c.team_id, u.c.game_id)
    )
    found = conn.execute(query).all()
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
    u, st, v = rows.units(conn), series_team.c, vetoes.c
    on = and_(st.series_id == u.c.series_id, st.team_id == u.c.team_id)
    query = (
        select(st.team_id, st.event, st.started_at, st.series_id)
        .distinct()
        .join_from(series_team, u, on)
        .order_by(st.team_id, st.event, st.started_at, st.series_id)
    )
    first: dict[tuple[str, str], str] = {}
    for sid, team, m in conn.execute(
        select(v.series_id, v.team_id, v.map)
        .where(v.action == VetoAction.ban)
        .order_by(v.series_id, v.seq)
    ):
        first.setdefault((sid, team), m)
    by_event: dict[tuple[str, str], list[str]] = defaultdict(list)
    for team, event, _, sid in conn.execute(query):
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
def _spots(
    conn: Connection, later: set[tuple[str, str]], cost: Mapping[str, int], workers: int
) -> tuple[dict, dict]:
    own: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    standard: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    for found in per_map(conn, cost, _spots_of_map, later, workers).values():
        for total, part in ((own, found[0]), (standard, found[1])):
            for team, counts in part.items():
                total[team] = [a + b for a, b in zip(total[team], counts, strict=True)]
    return own, standard


# one map's counts, to be added over the maps
def _spots_of_map(conn: Connection, m: str, later: set[tuple[str, str]]) -> tuple[dict, dict]:
    own: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    standard: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    radius = UTILITY_RADIUS
    p = spots.place(conn, ALL, m)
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
        test=test,
        maps=len(set().union(*(games.get(t, set()) for t in found.teams))),
        teams=len(found.teams),
        value=found.value,
        low=found.low,
        high=found.high,
        baseline=found.baseline,
    )


def _habit(key: HabitKey, side: Side | None, note: RepeatNote) -> HabitNote:
    return HabitNote(key=key, side=side, repeats=key not in HISTORY_ONLY, **note.model_dump())


def evaluate(conn: Connection, workers: int = 1) -> Evaluation:
    u = rows.units(conn)
    units = conn.execute(select(u.c.team_id, u.c.game_id, u.c.started_at, u.c.map)).all()
    later = later_games((t, g, at) for t, g, at, _ in units)
    games: dict[str, set[str]] = defaultdict(set)
    for team, game, _, _ in units:
        games[team].add(game)
    per_game = habits.per_game(conn)

    def halves(key: HabitKey, side: Side | None = None) -> HabitNote:
        found = [r for r in per_game[key] if side is None or r[3] == side]
        note = _note(correlation(_halves(found, later)), HabitTest.correlation, games)
        return _habit(key, side, note)

    def skill(key: HabitKey) -> HabitNote:
        note = _note(brier_skill(_cells(per_game[key], later)), HabitTest.brier_skill, games)
        return _habit(key, None, note)

    comp = _note(share_gain(_comps(conn, later)), HabitTest.share_gain, games)
    notes = [
        halves(HabitKey.pace, Side.attacker),
        halves(HabitKey.pace, Side.defender),
        halves(HabitKey.trade),
        skill(HabitKey.operator),
        halves(HabitKey.post_plant, Side.attacker),
        halves(HabitKey.spacing, Side.attacker),
        skill(HabitKey.pistol),
        _habit(HabitKey.comp, None, comp),
    ]
    own, standard = _spots(conn, later, Counter(m for *_, m in units), workers)
    bans, series = _first_bans(conn)
    series_games: dict[str, set[str]] = defaultdict(set)
    sid_of = dict(conn.execute(select(u.c.game_id, u.c.series_id)).all())
    for team, sids in series.items():
        series_games[team] = {g for g in games[team] if sid_of.get(g) in sids}
    return Evaluation(
        habit_notes=notes,
        spots_own=_note(share_gain(own), HabitTest.share_gain, games),
        spots_standard=_note(share_gain(standard), HabitTest.share_gain, games),
        first_ban=_note(share_gain(bans), HabitTest.share_gain, series_games, Unit.series),
        veto_holdout=holdout(conn),
    )


def _number(value: float | None) -> str:
    return "-" if value is None else f"{value + 0.0:+.3f}"  # + 0.0: no "-0.000"


def _share(value: float | None) -> str:
    return "-" if value is None else f"{100 * value:.0f}%"


# one line: mdformat joins a paragraph
INTRO = " ".join(
    [
        "Generated by `uv run val-scout evaluate`; do not edit by hand. Aggregates over every kept",
        "map of the GRID data. Each team's maps are put in date order: the first half is",
        "earlier, the rest later (the first ban: series within one event). A value above 0 means",
        "the earlier half forecasts the later one. correlation: rank correlation of team rates",
        f"across teams with {LEAST}+ units in each half. brier_skill: the team's earlier rate per",
        f"map and side, shrunk towards the league's with {PRIOR} rounds, as a forecast of every",
        "later round, against the league rate alone. share_gain: the share of later units where",
        "the team's earlier favourite returns, minus the baseline's share (comp: the league's",
        "most played comp on the map; spots: other teams' maps with the same agent, map and side;",
        "first ban: the league's most frequent earlier first ban in the event). The interval is",
        f"95%, from {DRAWS} bootstrap draws over teams (seed {SEED}). Side -: sides pooled.",
    ]
)


VETO_INTRO = " ".join(
    [
        "Every series with recorded veto steps is forecast by the veto plan",
        "(`GET /api/teams/{team}/veto/plan`) from the two teams' earlier series only; the team",
        "with the lower ID is the plan's team. A ban is a team's first ban, a pick hits when the",
        "team picked that map, and a step with no map named is `too_few` and counts as a miss.",
        "n is steps (two teams per series, the decider once), x the hits. Each team is read in",
        "its own window; a team with fewer than 2 earlier series has no step at all, counted as",
        "`too_few` here. A group of one series is not shown. The league baseline",
        "names the most common map of every earlier series (first bans, picks, deciders; a map",
        "already named earlier in the order is skipped) on the same steps.",
        f"The interval is 95%, from {DRAWS} bootstrap draws over whole series (seed {SEED}).",
        "Beats league: yes when the interval of the gain is above 0, worse when below, otherwise",
        "no difference shown; no interval under 10 series. The first table is the plan as a coach",
        "sees it: the meta window when the team has 5 earlier maps (verdict habit, first bans",
        "only), else the season (history). The second table gives the same steps to each window,",
        "on the steps where the meta window named a map; a window with no map counts as a miss.",
        "Over all: the window's hits minus the all-history window's on the same steps.",
    ]
)


def _hits(n: VetoScoreNote) -> str:
    return f"{n.hits}/{n.steps}"


def _interval(low: float | None, high: float | None, shown: Callable[[float | None], str]) -> str:
    return "-" if low is None else f"{shown(low)} to {shown(high)}"


def _beats(n: VetoScoreNote) -> str:
    if n.gain_low is None or n.gain_high is None:
        return "-"
    if n.gain_low > 0:
        return "yes"
    return "worse" if n.gain_high < 0 else "no difference shown"


def _over_all(n: VetoScoreNote) -> str:
    if not isinstance(n, VetoWindowNote) or n.over_all is None or n.window != VetoWindow.meta:
        return "-"
    return f"{_number(n.over_all)} ({_interval(n.over_all_low, n.over_all_high, _number)})"


def _veto_table(head: str, rows_: list[tuple[str, VetoScoreNote]], label: str) -> list[str]:
    heading = (
        f"| Step | {label} | Series | Hits | 95% interval | League hits | Gain | 95% interval |"
    )
    out = [
        heading + " Beats league | Over all |",
        "| -- | -- | -: | -: | -- | -: | -: | -- | -- | -- |",
    ]
    for key, n in rows_:
        rate = _interval(n.low, n.high, _share)
        gain = _interval(n.gain_low, n.gain_high, _number)
        out.append(
            f"| {n.step.value} | {key} | {n.series} | {_hits(n)} | {rate} | "
            f"{n.league_hits}/{n.steps} | {_number(n.gain)} | {gain} | {_beats(n)} | "
            f"{_over_all(n)} |"
        )
    return [head, "", *out, ""]


def _veto_markdown(held: VetoHoldoutNote) -> list[str]:
    return [
        "",
        "## Veto plan held out in time",
        "",
        VETO_INTRO,
        "",
        f"Series with recorded veto steps: {held.vetoed_series}; scored: {held.scored_series}.",
        "",
        *_veto_table(
            "### The plan by verdict",
            [(n.verdict.value, n) for n in held.by_verdict],
            "Verdict",
        ),
        *_veto_table(
            "### One window at a time",
            [(n.window.value, n) for n in held.by_window],
            "Window",
        ),
    ]


def to_markdown(evaluation: Evaluation) -> str:
    entries: list[tuple[str, str, str, RepeatNote]] = [
        (n.key.value, n.side or "-", "repeats" if n.repeats else "history only", n)
        for n in evaluation.habit_notes
    ]
    entries += [
        ("utility spot in 4+ maps and 80%+ of them", "", "", evaluation.spots_own),
        ("utility spot in under 40% of maps", "", "", evaluation.spots_standard),
        ("first map ban within one event", "", "", evaluation.first_ban),
    ]
    out = [
        "# What repeats",
        "",
        INTRO,
        "",
        "| Habit | Side | Label | Test | Teams | Maps | Value | 95% interval | Baseline |",
        "| -- | -- | -- | -- | -: | -: | -: | -- | -: |",
    ]
    for name, side, label, n in entries:
        interval = f"{_number(n.low)} to {_number(n.high)}" if n.low is not None else "-"
        out.append(
            f"| {name} | {side} | {label} | {n.test.value} | {n.teams} | {n.maps} | "
            f"{_number(n.value)} | {interval} | {_share(n.baseline)} |"
        )
    out += _veto_markdown(evaluation.veto_holdout)
    return "\n".join(out).rstrip("\n") + "\n"
