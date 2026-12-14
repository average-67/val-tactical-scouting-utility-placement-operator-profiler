from collections import Counter
from functools import partial
from typing import TYPE_CHECKING

from val_scout.core.floor import (
    one_game,
)
from val_scout.export.leak.payload import Finding, Known
from val_scout.export.privacy.relations import (
    WINDOWED,
    Relation,
    across_league_windows,
    across_maps,
    across_slices,
    across_windows,
    catalog_relations,
    one_game_left,
)
from val_scout.schemas.enums import Feature

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator

    from val_scout.dao.app import Row
    from val_scout.export.privacy.kept import KeptUnits


# the relations of a stored answer; an answer of another shape has none (its shape is the
# schema's to check)
def relations_of(make: Callable[[], list[Relation]]) -> list[Relation]:
    try:
        return make()
    except KeyError, TypeError, IndexError:
        return []


def remainders(table: str, at: str, relations: list[Relation]) -> Iterator[Finding]:
    for relation in relations:
        if one_game_left(relation):
            yield Finding(table, f"{at}/{relation.name}", "one_game_remainder")


def window_remainders(found: list[Row], kept: KeptUnits | None = None) -> Iterator[Finding]:
    if kept is None:
        for row in found:
            if one_game(row["games"]):
                yield Finding("catalog_windows", "windows", "one_game_group")
        return
    by_team: dict[str, dict[str, int]] = {}
    for r in found:
        by_team.setdefault(r["team"], {})[r["window"]] = r["games"]
    for team, games in by_team.items():
        relations = catalog_relations(team, games, kept)
        yield from remainders("catalog_windows", "windows", relations)


# the all-maps answer against the answers on each map
def answers_across_maps(found: dict[tuple[str, str, str], dict[str, dict]]) -> Iterator[Finding]:
    for (team, window, feature), by_map in found.items():
        if "" not in by_map:
            continue
        if feature == Feature.habits:
            parts = [b for m, b in sorted(by_map.items()) if m]
            relations = relations_of(partial(across_maps, by_map[""], parts))
            yield from remainders("answers", "habits", relations)
        else:
            relations = relations_of(partial(across_slices, feature, by_map))
            yield from remainders("answers", f"{team}/{window}/{feature}", relations)


# a cell in a window and in the windows under it differs by 0 or 2+
def answers_across_windows(
    windowed: dict[tuple[str, str, str], dict[str, dict]], known: Known
) -> Iterator[Finding]:
    if known.kept is None:
        return
    for (team, feature, _), bodies in windowed.items():
        if feature in WINDOWED:
            tree = known.kept.tree(team)
            relations = across_windows(feature, tree, bodies)
            if feature == Feature.site_read:
                league_windows = {
                    window: known.kept.league_windows.get((team, window), window)
                    for window in bodies
                }
                relations += across_league_windows(feature, tree, bodies, league_windows)
            yield from remainders("answers", f"{team}/{feature}", relations)


# The all-maps filter values are the sum of the per-map ones: a difference would show one game.
def filter_sums(by_map: dict[str, object]) -> bool:
    def values(body: object) -> Counter[tuple[str, str]]:
        row_values = body["values"] if isinstance(body, dict) else []
        return Counter({(r["kind"], r["value"]): r["played"] for r in row_values})

    def windows(body: object) -> Counter[str]:
        found = body["windows"] if isinstance(body, dict) else []
        return Counter({w["value"]: w["played"] for w in found})

    if "" not in by_map:
        return True
    if values(by_map[""]) != sum((values(b) for m, b in by_map.items() if m), Counter()):
        return False
    whole, parts = windows(by_map[""]), sum((windows(b) for m, b in by_map.items() if m), Counter())
    return all(
        (left := whole.get(window, 0) - parts.get(window, 0)) >= 0 and not one_game(left)
        for window in whole.keys() | parts.keys()
    )
