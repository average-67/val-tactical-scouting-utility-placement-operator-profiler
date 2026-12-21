# Which key parts each stored feature is written at, declared once: the writer checks every row
# against it (`check`) and a test ties it to the answer reads and the routes.

from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.dao.answers import KEY
from val_scout.schemas.enums import Feature, Weapon, weapon_feature

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping

type Shape = tuple[str, ...]  # the key parts a stored answer has set, in `KEY` order


@dataclass(frozen=True, slots=True)
class Stored:
    shapes: frozenset[Shape]


def _window(*, whole: bool = True, by_map: bool = False, opponent: bool = False) -> Stored:
    maps = [(), ("map",)] if whole and by_map else [("map",)] if by_map else [()]
    sliced = [(), ("opponent",)] if opponent else [()]
    return Stored(
        frozenset(
            tuple(k for k in KEY if k in {"team", "window", *s, *m}) for s in sliced for m in maps
        )
    )


def _per_weapon(base: Feature, stored: Stored) -> dict[Feature, Stored]:
    return {weapon_feature(base, w): stored for w in Weapon}


LAYOUT: Mapping[Feature, Stored] = {
    Feature.players: _window(by_map=True),
    Feature.veto: _window(),
    Feature.overview: _window(),
    Feature.protect: _window(),
    Feature.spike: _window(),
    Feature.history: _window(),
    Feature.replay: _window(),
    Feature.review: _window(),
    Feature.habits: _window(by_map=True),
    **_per_weapon(Feature.operator, _window(by_map=True, opponent=True)),
    **_per_weapon(Feature.operator_timing, _window(whole=False, by_map=True, opponent=True)),
    Feature.maps_utility: _window(whole=False, by_map=True, opponent=True),
    Feature.maps_fights: _window(whole=False, by_map=True, opponent=True),
    Feature.spots: _window(whole=False, by_map=True, opponent=True),
    Feature.counters: _window(),
    Feature.matchup: Stored(frozenset({("team", "window", "opponent")})),
    Feature.filters: Stored(frozenset({("team",), ("team", "map"), ("team", "window")})),
    Feature.accuracy: Stored(frozenset({()})),
    Feature.rating: Stored(frozenset({(), ("team",)})),
}


def check(rows: Iterable[Mapping[str, object]]) -> None:
    for r in rows:
        shape = tuple(k for k in KEY if r.get(k))
        if shape not in LAYOUT[Feature(str(r["feature"]))].shapes:
            msg = f"{r['feature']} is not stored at {shape}"
            raise ValueError(msg)
