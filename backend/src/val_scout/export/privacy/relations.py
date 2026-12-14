# Pure relations (a total over its parts): the writer settles them, the scan only checks them.

from dataclasses import dataclass
from operator import itemgetter
from typing import TYPE_CHECKING, Any

from val_scout.core.floor import is_rate, one_game
from val_scout.core.windows import ALL, OPPONENT, RANGED, split_opponent
from val_scout.schemas.enums import OPERATOR_FEATURES, Feature

if TYPE_CHECKING:
    from collections.abc import Callable, Mapping

    from val_scout.export.privacy.kept import KeptUnits

type Json = dict[str, Any]
type WindowTree = list[tuple[str, list[str]]]  # (parent window, windows under it)


# not frozen: a frozen dataclass sets every field through `object.__setattr__`, and a window of
# answers makes a million of these
@dataclass(slots=True)
class Relation:
    name: str
    total: int
    parts: list[Json]  # Rate dicts, as dumped
    field: str = "n"  # the count the relation subtracts: `n`, or `x` across windows
    # a remainder that subtracted nothing shown is the total itself, which is published as it is
    new_only: bool = False

    @property
    def left(self) -> int:
        return self.total - sum(map(itemgetter(self.field), self.parts))


def one_game_left(relation: Relation) -> bool:
    return one_game(relation.left) and (not relation.new_only or relation.left != relation.total)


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
            # the rounds and the wins of the two sides are the window's
            Relation("sides", body["rounds"], [s["rounds"] for s in body["sides"]]),
            Relation(
                "sides_won",
                sum(m["rounds"]["x"] for m in found),
                [s["rounds"] for s in body["sides"]],
                "x",
            ),
        ]
    if feature in OPERATOR_FEATURES:
        rounds = body["hold"]["attacker"]["n"] + body["hold"]["defender"]["n"]
        return [
            Relation("by_buy", rounds, list(body["by_buy"].values())),
            Relation("by_map", rounds, [m["hold"] for m in body["by_map"]]),
            Relation("won", rounds, [body["won_with"], body["won_without"]]),
            *_by_holder(body, "by_agent"),
            *_by_holder(body, "by_player"),
            *_agents_vs_players(body),
        ]
    if feature == Feature.site_read:
        return [r for key in ("cells", "league") for r in _site_ends(body, key)]
    if feature == "veto":
        return _veto_relations(body)
    return []


# the rounds of a site-read end (a time into the round) over the cells shown at it: the cells under
# the floor are not shown, so what the shown ones leave must be 0 or 2+ (a hidden cell counts 0)
def _site_ends(body: Json, key: str) -> list[Relation]:
    ends: dict[int, list[Json]] = {}
    for cell in body[key]:
        ends.setdefault(cell["by_s"], []).append(cell["rounds"])
    return [
        Relation(f"{key}/{end}", max(p["n"] for p in parts), parts, "x", new_only=True)
        for end, parts in sorted(ends.items())
        if any(p["n"] for p in parts)
    ]


# The team's counts over the same counts of the holders the answer lists, by agent or by player:
# rounds held, held per side and per buy, rounds won, and the first duels. What the listed holders
# leave of each must be 0 or 2+, or the unlisted holders' one round is the difference. The writer
# hides the smallest listed part (and then the rest of that row, `_hide_blocks`).
def _by_holder(body: Json, key: str) -> list[Relation]:
    found = body.get(key, [])
    if not found:
        return []
    out = [
        Relation(key, body["won_with"]["n"], [h["held"] for h in found], "x"),
        Relation(
            f"{key}/won", body["won_with"]["x"], [h["won_with"] for h in found], "x", new_only=True
        ),
    ]
    for side, rate in body["hold"].items():
        parts = [h["hold"][side] for h in found]
        out.append(Relation(f"{key}/{side}", rate["x"], parts, "x", new_only=True))
    for buy, rate in body["by_buy"].items():
        parts = [h["by_buy"][buy] for h in found]
        out.append(Relation(f"{key}/{buy}", rate["x"], parts, "x", new_only=True))
    duels = body["opening_duels"]
    parts = [h["opening_duels"] for h in found]
    return out + [
        Relation(f"{key}/duels/{f}", duels[f], parts, f, new_only=True) for f in ("n", "x")
    ]


# The agent rows and the player rows count the same rounds: what the listed agents hold over the
# listed players (unlisted players on a listed agent), and the other way, must be 0 or 2+ too.
def _agents_vs_players(body: Json) -> list[Relation]:
    agents = [h["held"] for h in body.get("by_agent", [])]
    players = [h["held"] for h in body.get("by_player", [])]
    if not agents or not players:
        return []
    return [
        Relation("by_agent/by_player", sum(a["x"] for a in agents), players, "x", new_only=True),
        Relation("by_player/by_agent", sum(p["x"] for p in players), agents, "x", new_only=True),
    ]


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
    Feature.site_read,
    *OPERATOR_FEATURES,
}
CONTAINERS = (dict, list)  # a constant tuple: `dict | list` is rebuilt at every call
ID_FIELDS = (
    "name",
    "agent",
    "player",
    "map",
    "buy",
    "key",
    "side",
    "ability",
    "gone",
    "then",
    "action",
    "by_s",
    "area",
    "site",
)


def cells(value: object, path: tuple = (), *, league: bool = False) -> dict[tuple, Json]:
    out: dict[tuple, Json] = {}
    _collect(out, value, path, league=league)
    return out


# one dict is filled in; a scalar adds nothing, so only dicts and lists are entered
def _collect(out: dict[tuple, Json], value: object, path: tuple, *, league: bool) -> None:
    if isinstance(value, dict):
        if is_rate(value):
            out[path] = value
            return
        for k, v in value.items():
            if isinstance(v, CONTAINERS) and (league or "league" not in k):
                _collect(out, v, (*path, k), league=league)
    elif isinstance(value, list):
        for item in value:
            if isinstance(item, dict) and "cell" not in item:
                ident = tuple(item[f] for f in ID_FIELDS if f in item)
                _collect(out, item, (*path, ident), league=league)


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
    labels: dict[tuple, str] = {}  # a path is named once, not once per parent
    for parent, kids in tree:
        kid_cells = [found[k] for k in kids if k in found]
        if not kid_cells:
            continue
        for path, rate in found.get(parent, {}).items():
            if rate.get("hidden") or rate["n"] == 0:
                continue
            parts = [c[path] for c in kid_cells if path in c]
            for p in parts:
                if p["n"] > 0:
                    break
            else:
                continue
            label = labels.get(path)
            if label is None:
                label = labels[path] = "/".join(map(str, path))
            out += [Relation(f"{parent}/{label}/{f}", rate[f], parts, f) for f in fields]
    return out


def across_league_windows(
    feature: str,
    tree: WindowTree,
    bodies: dict[str, Json],
    league_windows: Mapping[str, str],
) -> list[Relation]:
    if feature != Feature.site_read:
        return []
    same_population: WindowTree = []
    for parent, kids in tree:
        same = [
            kid
            for kid in kids
            if league_windows.get(parent, parent) == league_windows.get(kid, kid)
        ]
        if same:
            same_population.append((parent, same))
    league_bodies = {window: {"league": body.get("league", [])} for window, body in bodies.items()}
    return across_windows(feature, same_population, league_bodies, league=True)


# the cross-window relations and each window's own: hiding a cell for one can leave one series
# for the other, so they are settled together
def window_relations(
    feature: str,
    tree: WindowTree,
    bodies: dict[str, Json],
    league_windows: Mapping[str, str] | None = None,
) -> list[Relation]:
    own = [r for body in bodies.values() for r in inside(feature, body)]
    league = (
        across_league_windows(feature, tree, bodies, league_windows)
        if league_windows is not None
        else []
    )
    return [*across_windows(feature, tree, bodies), *league, *own]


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
def catalog_relations(team: str, games: dict[str, int], kept: KeptUnits) -> list[Relation]:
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


def filter_window_relations(tree: WindowTree, entries: list[dict]) -> list[MapRelation]:
    found = {
        entry["value"]: entry
        for entry in entries
        if isinstance(entry, dict) and "value" in entry and "played" in entry
    }
    return [
        (found[parent], [found[kid] for kid in kids if kid in found])
        for parent, kids in tree
        if parent in found and any(kid in found for kid in kids)
    ]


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
    found = total["played"] if isinstance(total, dict) else total
    shown = sum(p["played"] for p in parts if p["played"] is not None)
    return found is not None and one_game(found - shown)
