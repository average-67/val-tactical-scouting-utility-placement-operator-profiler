import json
from functools import partial
from typing import TYPE_CHECKING

from val_scout.core.floor import (
    MIN_CELL,
    MIN_GAMES,
)
from val_scout.core.windows import opponent_key
from val_scout.dao.app_schema import ANSWER_KEY
from val_scout.export.leak.payload import Finding, Known, payload, text_verdict
from val_scout.export.leak.remainders import (
    answers_across_maps,
    answers_across_windows,
    filter_sums,
    relations_of,
    remainders,
)
from val_scout.export.privacy.relations import (
    SLICED,
    filter_window_relations,
    inside,
    map_relations,
    one_map_left,
)
from val_scout.schemas.enums import OPERATOR_FEATURES, OPPONENT_FEATURES, Feature

if TYPE_CHECKING:
    from collections.abc import Iterator

    from val_scout.dao.app import Row
    from val_scout.export.privacy.kept import KeptUnits

VETO_KEYS = {"maps", "after", "usual", "thin", "pool"}  # shares only, never one order


class Units:
    def __init__(self, kept: KeptUnits) -> None:
        self.kept = kept

    # A (team, map, window) must come from kept games only: a unit of fewer maps is never shown.
    def unit(self, team: str, m: str, window: str) -> str | None:
        if window not in self.kept.windows:
            return "unknown_window"
        if m and (team, m, window) not in self.kept.games:
            return "unkept_unit"
        return None

    # Every level is summed from the kept units: its maps must be exactly theirs.
    def total(self, team: str, m: str, window: str, maps: object) -> bool:
        kept_maps = sum(
            n
            for (t, mm, w), n in self.kept.games.items()
            if t == team and w == window and (not m or mm == m)
        )
        return maps == kept_maps

    # A player line adds up from the player's kept maps only: `MIN_GAMES` or more of them.
    def roster(self, team: str, window: str, players: list[dict], m: str = "") -> bool:
        return all(
            p["maps"].get("hidden")
            or MIN_GAMES
            <= p["maps"]["x"]
            <= self.kept.player_maps.get((team, m, window, p["name"]), 0)
            for p in players
        )

    # A named handle (Operator holder, spot players) has `MIN_GAMES` kept maps in the window.
    def named(self, team: str, window: str, handles: list[str | None], m: str = "") -> bool:
        return all(
            h is None or self.kept.player_maps.get((team, m, window, h), 0) >= MIN_GAMES
            for h in handles
        )


def scan_answers(found: list[Row], known: Known) -> Iterator[Finding]:
    units = Units(known.kept) if known.kept else None
    filters: dict[str, dict[str, object]] = {}
    by_map: dict[tuple[str, str, str], dict[str, dict]] = {}  # the habits and sliced answers
    windowed: dict[tuple[str, str, str], dict[str, dict]] = {}
    for r in ({**r, "payload": json.loads(r["payload"])} for r in found):
        # the row's key names the place unless the key itself leaks
        leaks = any(text_verdict(r[k], known) for k in ANSWER_KEY if r[k])
        at = "answers" if leaks else "/".join(r[k] for k in ANSWER_KEY)
        yield from payload("answers", at, r["payload"], known)
        if r["feature"] == Feature.filters:
            yield from _filters_row(r, at, known, filters)
            continue
        if r["feature"] == Feature.reference:  # league-wide, no team or window
            continue
        yield from remainders(
            "answers", at, relations_of(partial(inside, r["feature"], r["payload"]))
        )
        # an opponent's slice is read in its own window
        w = r["window"]
        if r["feature"] in OPPONENT_FEATURES and r["opponent"]:
            w = opponent_key(w, r["opponent"])
        windowed.setdefault((r["team"], r["feature"], r["map"]), {})[w] = r["payload"]
        if r["feature"] == Feature.habits or r["feature"] in SLICED:
            by_map.setdefault((r["team"], w, r["feature"]), {})[r["map"]] = r["payload"]
        if units and (rule := units.unit(r["team"], r["map"], w)):
            yield Finding("answers", at, rule)
        yield from (Finding("answers", at, rule) for rule in _answer({**r, "window": w}, units))
    for team, by_map_filters in filters.items():
        yield from _filter_remainders(team, by_map_filters, known.kept)
    yield from answers_across_windows(windowed, known)
    yield from answers_across_maps(by_map)


def _filter_remainders(
    team: str, by_map: dict[str, object], kept: KeptUnits | None
) -> Iterator[Finding]:
    if not filter_sums(by_map):
        yield Finding("answers", "filters", "difference")
    if kept is None:
        return
    tree = kept.tree(team)
    for map_name, body in by_map.items():
        if not isinstance(body, dict):
            continue
        entries = body.get("windows", [])
        if isinstance(entries, list) and any(
            one_map_left(relation) for relation in filter_window_relations(tree, entries)
        ):
            yield Finding("answers", f"{team}/{map_name}/filters", "one_game_remainder")


# a menu row is summed later; an opponents row holds no menu, only its map counts
def _filters_row(
    r: dict, at: str, known: Known, filters: dict[str, dict[str, object]]
) -> Iterator[Finding]:
    if "values" in r["payload"]:
        filters.setdefault(r["team"], {})[r["map"]] = r["payload"]
    elif known.kept and _opponent_maps_left(r, known.kept):
        yield Finding("answers", at, "one_game_remainder")


# the opponents' maps in a window must not leave one map of it, nor of each opponent's maps
def _opponent_maps_left(r: dict, kept: KeptUnits) -> bool:
    def total(m: str) -> int:
        return sum(
            n
            for (t, mm, w), n in kept.games.items()
            if (t, w) == (r["team"], r["window"]) and (not m or mm == m)
        )

    entries = r["payload"].get("opponents", [])
    return any(one_map_left(rel) for rel in map_relations(entries, total))


def _answer(r: dict, units: Units | None) -> Iterator[str]:
    feature, team, window, m, body = r["feature"], r["team"], r["window"], r["map"], r["payload"]
    if feature == "spots" and any(p["maps"]["x"] < MIN_GAMES for p in body["spots"]):
        yield "one_game_group"
    if feature in {"matchup", "counters"}:
        found = body["counters"]
        if any(c["hit"]["n"] < MIN_CELL for c in found):
            yield "thin_counter"
        if any(n["count"]["x"] < MIN_CELL for c in found for n in c["clear_with"]):
            yield "thin_near"
    if feature == "site_read" and any(
        not c["rounds"].get("hidden") and c["rounds"]["x"] < MIN_CELL
        for key in ("cells", "league")
        for c in body[key]
    ):
        yield "thin_cell"
    if feature == "veto" and (
        set(body) - VETO_KEYS
        or any(
            s["rate"]["x"] < MIN_GAMES and not s["rate"].get("hidden")
            for s in body.get("usual", [])
        )
    ):
        yield "veto_sequence"
    elif feature == "overview" and units and not units.total(team, m, window, body["maps_played"]):
        yield "unit_maps"
    elif feature == "players" and units and not units.roster(team, window, body["players"], m):
        yield "one_game_player"
    # an Operator holder is named on a map slice by the maps played there
    if units and not units.named(
        team, window, _handles(feature, body), m if feature in OPERATOR_FEATURES else ""
    ):
        yield "one_game_player"


def _handles(feature: str, body: dict) -> list[str | None]:
    if feature in OPERATOR_FEATURES:
        return [body["main_holder"]]
    if feature == "spots":
        return [h for s in body["spots"] for h in [*s["players"], s.get("owner")]] + [
            a["top_player"] for a in body["abilities"]
        ]
    return []
