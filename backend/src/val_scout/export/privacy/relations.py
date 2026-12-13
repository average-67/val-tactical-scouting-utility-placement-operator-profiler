# A total minus its published parts must be 0 or 2+, or subtraction reveals one game. Pure: the
# writer (settle.py) hides the smallest visible part of a relation that leaves one game, and the
# leak scan (export/check.py) checks the same relations. A hidden part counts 0.

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from val_scout.core.floor import is_rate, one_game
from val_scout.core.windows import ALL, OPPONENT, RANGED, split_opponent
from val_scout.schemas.enums import OPERATOR_FEATURES, Feature

if TYPE_CHECKING:
    from collections.abc import Callable

    from val_scout.export.privacy.kept import Kept

type Json = dict[str, Any]
type WindowTree = list[tuple[str, list[str]]]  # (parent window, windows under it)


@dataclass(frozen=True, slots=True)
class Relation:
    name: str
    total: int
    parts: list[Json]  # Rate dicts, as dumped
    field: str = "n"  # the count the relation subtracts: `n`, or `x` across windows

    @property
    def left(self) -> int:
        return self.total - sum(p[self.field] for p in self.parts)


def one_game_left(relation: Relation) -> bool:
    return one_game(relation.left)


# the totals and parts inside one answer: the maps and rounds of an overview over its map
# records; the rounds of an Operator answer over its buys, maps and results
def inside(feature: str, body: Json) -> list[Relation]:
    if feature == "overview":
        found = body["maps"]
        return [
            Relation("maps", body["maps_played"], [m["maps"] for m in found]),
            Relation("rounds", body["rounds"], [m["rounds"] for m in found]),
            Relation("economy", body["rounds"], [e["won"] for e in body["economy"]]),
            # the wins a hidden buy leaves are its round's result
            Relation(
                "economy_won",
                sum(m["rounds"]["x"] for m in found),
                [e["won"] for e in body["economy"]],
                "x",
            ),
        ]
    if feature in OPERATOR_FEATURES:
        rounds = body["hold"]["attacker"]["n"] + body["hold"]["defender"]["n"]
        return [
            Relation("by_buy", rounds, list(body["by_buy"].values())),
            Relation("by_map", rounds, [m["hold"] for m in body["by_map"]]),
            Relation("won", rounds, [body["won_with"], body["won_without"]]),
            *_by_agent(body),
        ]
    if feature == "veto":
        return _veto_relations(body)
    return []


# the rounds held by agent over the rounds held, when the answer lists agents
def _by_agent(body: Json) -> list[Relation]:
    parts = [a["held"] for a in body.get("by_agent", [])]
    return [Relation("by_agent", body["won_with"]["n"], parts, "x")] if parts else []


# the veto fields that cannot sum over n: one first ban, one pick and one decider a series
VETO_PARTS = ("first_bans", "picks", "decider")


# series left after the first bans, picks or deciders of every map: the parts are counted by x
def _veto_relations(body: Json) -> list[Relation]:
    # a hidden cell has n = 0: the series count is the largest n of any cell
    total = max((m[f]["n"] for m in body["maps"] for f in ("bans", *VETO_PARTS)), default=0)
    return [
        Relation(field, total, [m[field] for m in body["maps"] if not m[field]["hidden"]], "x")
        for field in VETO_PARTS
        if total
    ]


# a habit's all-maps count over the same habit on each map of the window
def across_maps(whole: Json, by_map: list[Json]) -> list[Relation]:
    out = []
    for habit in whole["habits"]:
        for field in ("rate", "league", "seen"):
            parts = [
                h[field]
                for body in by_map
                for h in body["habits"]
                if (h["key"], h["side"]) == (habit["key"], habit["side"])
            ]
            out.append(
                Relation(f"{habit['key']}/{habit['side']}/{field}", habit[field]["n"], parts)
            )
    return out


# The same cell in a window and in the windows under it (all over seasons, a season over its
# events, a window over its opponents): a cell is a rate found by its names in the answer, and a
# window that leaves it out counts 0. Counts that need not add up are left out: the league's, and
# the spots themselves (their cell and agent change with the window); the spots answer's ability
# table does add up. `x` is subtracted too except for habits, whose rate is of the
# window's own top comp.
# the features whose answer counts the same cells in every window
WINDOWED = {
    Feature.players,
    Feature.veto,
    Feature.overview,
    Feature.habits,
    Feature.spots,
    *OPERATOR_FEATURES,
}
ID_FIELDS = ("name", "agent", "map", "buy", "key", "side", "ability", "gone", "then", "action")


def cells(value: object, path: tuple = (), *, league: bool = False) -> dict[tuple, Json]:
    out: dict[tuple, Json] = {}
    if isinstance(value, dict):
        if is_rate(value):
            return {path: value}
        for k, v in value.items():
            if league or "league" not in k:
                out |= cells(v, (*path, k), league=league)
    elif isinstance(value, list):
        for item in value:
            if isinstance(item, dict) and "cell" not in item:
                ident = tuple(item[f] for f in ID_FIELDS if f in item)
                out |= cells(item, (*path, ident), league=league)
    return out


def across_windows(
    feature: str,
    tree: WindowTree,
    bodies: dict[str, Json],
    *,
    league: bool = False,
) -> list[Relation]:
    found = {w: cells(b, league=league) for w, b in bodies.items()}
    out = []
    fields = ("n",) if feature == "habits" else ("n", "x")
    for parent, kids in tree:
        kid_cells = [found[k] for k in kids if k in found]
        if not kid_cells:
            continue
        for path, rate in found.get(parent, {}).items():
            if rate.get("hidden") or rate["n"] == 0:
                continue
            parts = [c[path] for c in kid_cells if path in c]
            if not any(p["n"] > 0 for p in parts):
                continue
            for field in fields:
                name = f"{parent}/{'/'.join(map(str, path))}/{field}"
                out.append(Relation(name, rate[field], parts, field))
    return out


# the cross-window relations and each window's own: hiding a cell for one can leave one series
# for the other, so they are settled together
def window_relations(feature: str, tree: WindowTree, bodies: dict[str, Json]) -> list[Relation]:
    own = [r for body in bodies.values() for r in inside(feature, body)]
    return [*across_windows(feature, tree, bodies), *own]


# the windows of one team: all over its seasons, each season over its events, and every patch-range
# or last-N window (meta, range, season or event range, last) against each of them, since the rest
# of a window is what is left; a range inside another range (`members`: the games of each
# window) is a pair too: ranges nest in many ways, and each pair must differ by 0 or 2+ in every
# cell
def window_tree(
    team: str,
    kinds: dict[tuple[str, str], str],
    season_events: dict[tuple[str, str], set[str]],
    members: dict[tuple[str, str], frozenset[str]] | None = None,
) -> WindowTree:
    def of(kind: str) -> list[str]:
        return sorted(w for (t, w), k in kinds.items() if t == team and k == kind)

    seasons = of("season")
    ranged = sorted(w for (t, w), k in kinds.items() if t == team and k in RANGED)
    tree = [(ALL, seasons)]
    tree += [(s, sorted(season_events.get((team, s), set()))) for s in seasons]
    tree += [(w, [k]) for w in (ALL, *seasons, *of("event")) for k in ranged]
    # a window over the windows of its opponents: a unit of one map against an opponent is not
    # published, so the parts rarely add up and the rest must still not be one map
    by_base: dict[str, list[str]] = {}
    for w in of(OPPONENT):
        by_base.setdefault(split_opponent(w)[0], []).append(w)
    tree += sorted(by_base.items())
    return tree + [(w, [k]) for w, k in nested(team, kinds, members or {}) if (w, [k]) not in tree]


# (parent, kid) for every window and every patch-range window inside it, by their games
def nested(
    team: str,
    kinds: dict[tuple[str, str], str],
    members: dict[tuple[str, str], frozenset[str]],
) -> list[tuple[str, str]]:
    mine = {w: g for (t, w), g in members.items() if t == team}
    ranged = sorted(w for w in mine if kinds.get((team, w)) in RANGED)
    return [(w, k) for w in sorted(mine) for k in ranged if k != w and mine[k] < mine[w]]


# The maps of a window add up to the window: the all-maps answer ("" in `by_map`) over the answer
# on each map, cell by cell. Only the features answered per map have these.
SLICED = {Feature.players, *OPERATOR_FEATURES}


def across_slices(feature: str, by_map: dict[str, Json]) -> list[Relation]:
    # the league's count of a window is the sum of its counts on each map; across windows it is not
    return across_windows(feature, [("", sorted(m for m in by_map if m))], by_map, league=True)


type Cell = tuple[str, str]  # a window and a map ("" for all maps)


# The window's games in the catalog (`games`: window -> maps, of one team) as relations: all over
# its seasons, a season over its events, a window over each range inside it.
def catalog_relations(team: str, games: dict[str, int], kept: Kept) -> list[Relation]:
    seasons = [
        window
        for (mapped_team, window), kind in kept.window_kinds.items()
        if mapped_team == team and kind == "season"
    ]
    relations = [Relation("all", games.get(ALL, 0), [{"n": games.get(s, 0)} for s in seasons])]
    relations.extend(
        Relation(
            season,
            games.get(season, 0),
            [{"n": games.get(event, 0)} for event in kept.season_events.get((team, season), set())],
        )
        for season in seasons
    )
    relations.extend(
        Relation(f"{parent}/{kid}", games.get(parent, 0), [{"n": games.get(kid, 0)}])
        for parent, kid in nested(team, kept.window_kinds, kept.members)
    )
    return relations


# A total minus its shown parts must not be one map: the window's maps over the opponents' (on
# all maps and on each map), and each opponent's maps over its maps per map. A total is a count or
# an entry whose `maps` may be hidden later; a hidden count is null. Not a `Relation`: its totals
# can be dicts and its parts carry only `maps`.
type MapRelation = tuple[int | dict, list[dict]]


def map_relations(entries: list[dict], total: Callable[[str], int]) -> list[MapRelation]:
    out: list[MapRelation] = [(total(""), entries)]
    out += [
        (total(m), [b for e in entries for b in e["by_map"] if b["map"] == m])
        for m in sorted({b["map"] for e in entries for b in e["by_map"]})
    ]
    out += [(e, e["by_map"]) for e in entries]
    return out


def one_map_left(relation: MapRelation) -> bool:
    total, parts = relation
    found = total["maps"] if isinstance(total, dict) else total
    shown = sum(p["maps"] for p in parts if p["maps"] is not None)
    return found is not None and one_game(found - shown)
