# A team's setup spots from its earlier maps, by the share of earlier maps they were seen in: a
# later map with the agent counts when the team casts there again; the baseline is every other
# team's maps with that agent on that map and side.

from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.rules import HABIT_GAMES, HABIT_SHARE, SETUP_T, STANDARD_SHARE
from val_scout.dao.build_reads import evaluation as evaluation_reads
from val_scout.evaluate.spots_player import SIDES
from val_scout.services.ledger import by_newest_event, game_info
from val_scout.services.spots.cluster import UTILITY_RADIUS, AbilityPoint, candidates, spot_hits
from val_scout.services.spots.shares import shares

if TYPE_CHECKING:
    from collections.abc import Iterable

    from sqlalchemy import Connection, Subquery

    from val_scout.services.spots.build import Place

type Split = tuple[set[tuple[str, str]], set[tuple[str, str]]]  # earlier and later (team, game)
type Counts = dict[str, list[int]]  # team -> x, n, baseline x, baseline n


def newest_event(conn: Connection, u: Subquery) -> Split:
    info = game_info(conn)
    by_team: dict[str, set[str]] = defaultdict(set)
    for team, game, _, _ in evaluation_reads.unit_games(conn, u):
        by_team[team].add(game)
    earlier: set[tuple[str, str]] = set()
    later: set[tuple[str, str]] = set()
    for team, games in by_team.items():
        older, newer = by_newest_event(games, info)
        earlier |= {(team, g) for g in older}
        later |= {(team, g) for g in newer}
    return earlier, later


def _by_team(found: Iterable) -> dict[str, list]:
    out: dict[str, list] = defaultdict(list)
    for c in found:
        out[c.team_id].append(c)
    return out


# the team's own spots, and the league's standard ones
def of_map(p: Place, split: Split) -> tuple[Counts, Counts]:
    own: Counts = defaultdict(lambda: [0, 0, 0, 0])
    standard: Counts = defaultdict(lambda: [0, 0, 0, 0])
    radius = UTILITY_RADIUS
    earlier, later = split
    for side in SIDES:
        on_side = [c for c in p.casts if c.side == side and c.t is not None and c.t < SETUP_T]
        base = [b for b in p.base if b.side == side]
        casts_of, base_of = _by_team(on_side), _by_team(base)
        for team in sorted(casts_of):
            mine = casts_of[team]
            before = [c for c in mine if (team, c.game_id) in earlier]
            after = [c for c in mine if (team, c.game_id) in later]
            found = candidates(before)
            if not found:
                continue
            at = [AbilityPoint(c["ability"], c["x"], c["y"]) for c in found]
            agents = [c["agent"] for c in found]
            earlier_base = [b for b in base_of[team] if (team, b.game_id) in earlier]
            seen = shares(agents, spot_hits(before, at, radius), earlier_base)
            chosen = []
            for i, s in enumerate(seen):
                x, n = s["games"]["count"], s["games"]["total"]
                if n and x >= HABIT_GAMES and x / n >= HABIT_SHARE:
                    chosen.append((i, own))
                elif n and x / n < STANDARD_SHARE:
                    chosen.append((i, standard))
            if not chosen:
                continue
            sub_at, sub_agents = [at[i] for i, _ in chosen], [agents[i] for i, _ in chosen]
            later_base = [b for b in base_of[team] if (team, b.game_id) in later]
            then = shares(sub_agents, spot_hits(after, sub_at, radius), later_base)
            others = shares(
                sub_agents,
                spot_hits((c for c in on_side if c.team_id != team), sub_at, radius),
                [b for b in base if b.team_id != team],
            )
            for (_, into), mine, theirs in zip(chosen, then, others, strict=True):
                if not mine["games"]["total"]:
                    continue
                s = into[team]
                s[0] += mine["games"]["count"]
                s[1] += mine["games"]["total"]
                s[2] += theirs["games"]["count"]
                s[3] += theirs["games"]["total"]
    return dict(own), dict(standard)


def total(by_map: Iterable[tuple[Counts, Counts]]) -> tuple[Counts, Counts]:
    own: Counts = defaultdict(lambda: [0, 0, 0, 0])
    standard: Counts = defaultdict(lambda: [0, 0, 0, 0])
    for found in by_map:
        for into, part in zip((own, standard), found, strict=True):
            for team, counts in part.items():
                into[team] = [a + b for a, b in zip(into[team], counts, strict=True)]
    return own, standard
