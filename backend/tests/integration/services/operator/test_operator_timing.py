# The Operator timeline over the made-up league plus a Lotus geometry: defender spawn at (0, 0),
# attacker spawn at (10000, 0), three plant sites at x = 4000. On defense a holder past x = 4500
# (5% of the spawn-to-spawn distance beyond the nearest site) stands forward. Ace holds it in
# round 4 of each kept map: at (6000, 0) for 0-7 s (forward), at (2000, 0) at 25 s (held back),
# and nowhere later: the last two windows have no position.

from typing import TYPE_CHECKING

import pytest

from support import build_db
from support.build_db import ACE, OSCAR, TANGO
from val_scout.core.floor import GRID
from val_scout.export.privacy.settle import publish
from val_scout.schemas.enums import Stance, Weapon
from val_scout.services.operator import timing as operator_timing

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection

KEPT = ("g1", "g2", "g3")


def _ability(game: str, t: float, side: str, x: float, y: float) -> dict:
    return {"game_id": game, "round": 1, "t": t, "player_id": ACE[0], "team_id": TANGO} | {
        "side": side,
        "ability": "smoke",
        "x": x,
        "y": y,
    }


def _position(game: str, t: float, x: float, weapon: str = "operator") -> dict:
    return {"game_id": game, "round": 4, "t": t, "player_id": ACE[0], "team_id": TANGO} | {
        "weapon": weapon,
        "x": x,
        "y": 0.0,
    }


@pytest.fixture(scope="module")
def timed(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    rows = build_db.tables()
    for g in KEPT:
        rows["abilities"] += [
            _ability(g, -10.0, "defender", 0.0, 0.0),
            _ability(g, -10.0, "attacker", 10000.0, 0.0),
            _ability(g, 50.0, "attacker", 5000.0, 5000.0),
            _ability(g, 50.0, "attacker", 5000.0, -5000.0),
        ]
        rows["sniper_positions"] += [_position(g, float(t), 6000.0) for t in range(8)]
        rows["sniper_positions"].append(_position(g, 25.0, 2000.0))
        rows["sniper_positions"] += [_position(g, float(t), 2000.0, "outlaw") for t in range(8)]
        rows["sniper_positions"] += [_position(g, float(t), 6000.0, "odin") for t in range(8)]
    sites = ((4000.0, 0.0), (4000.0, 4000.0), (4000.0, -4000.0))
    rows["plants"] += [
        {"game_id": KEPT[i % 3], "round": 2, "t": 50.0, "team_id": TANGO, "x": x, "y": y}
        for x, y in sites
        for i in range(5)
    ]
    path: Path = tmp_path_factory.mktemp("timed") / "build.duckdb"
    engine = build_db.write(path, rows)
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def _windows(out: operator_timing.OperatorTimingOut) -> list[tuple]:
    return [(w.start_s, w.end_s, w.stance, w.rate.x, w.rate.n) for w in out.windows]


def test_the_league_is_every_other_teams_rounds(timed: Connection) -> None:
    def league(team: str) -> list[tuple]:
        out = operator_timing.build(timed, team, "all", "lotus")
        return [(w.stance, w.rate.x, w.rate.n) for w in out.league]

    # only Tango holds an Operator: Oscar's league is Tango's rounds, Tango's league is empty
    assert league(OSCAR) == [
        (Stance.forward, 3, 3),
        (Stance.held_back, 0, 3),
        (Stance.none, 0, 0),
        (Stance.none, 0, 0),
    ]
    assert league(TANGO) == [(Stance.none, 0, 0)] * 4
    # the evaluation's curve is the same figure over every map
    assert operator_timing.league_curve(timed) == [(3, 3), (0, 3), (0, 0), (0, 0)]


def test_each_window_has_its_stance_and_an_empty_one_is_none(timed: Connection) -> None:
    out = operator_timing.build(timed, TANGO, "all", "lotus")
    assert _windows(out) == [
        (0, 20, Stance.forward, 3, 3),
        (20, 40, Stance.held_back, 0, 3),
        (40, 60, Stance.none, 0, 0),
        (60, 100, Stance.none, 0, 0),
    ]


def test_the_layer_keeps_cells_with_eight_positions(timed: Connection) -> None:
    layer = operator_timing.build(timed, TANGO, "cup-2025", "lotus").layer
    assert (layer.grid, layer.columns) == (GRID, ["cell", "side", "count"])
    assert [r[1:] for r in layer.rows] == [[1, 24]]  # (6000, 0) on defense; (2000, 0) has 3


def test_a_team_without_positions_has_an_empty_timeline(timed: Connection) -> None:
    out = operator_timing.build(timed, OSCAR, "all", "lotus")
    assert [(w.stance, w.rate.n) for w in out.windows] == [(Stance.none, 0)] * 4
    assert out.layer.rows == []


def test_a_hidden_timing_rate_hides_its_stance(tmp_path: Path) -> None:
    rows = build_db.tables()
    for game in KEPT:
        rows["abilities"] += [
            _ability(game, -10.0, "defender", 0.0, 0.0),
            _ability(game, -10.0, "attacker", 10000.0, 0.0),
            _ability(game, 50.0, "attacker", 5000.0, 5000.0),
            _ability(game, 50.0, "attacker", 5000.0, -5000.0),
        ]
    rows["sniper_positions"] = [_position("g1", 5.0, 6000.0)]
    sites = ((4000.0, 0.0), (4000.0, 4000.0), (4000.0, -4000.0))
    rows["plants"] += [
        {"game_id": KEPT[i % 3], "round": 2, "t": 50.0, "team_id": TANGO, "x": x, "y": y}
        for x, y in sites
        for i in range(5)
    ]
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    try:
        with engine.connect() as conn:
            body = publish(operator_timing.build(conn, TANGO, "all", "lotus"))
    finally:
        engine.dispose()

    assert isinstance(body, dict)
    windows = body["windows"]
    assert isinstance(windows, list)
    hidden = windows[0]
    assert isinstance(hidden, dict)
    rate = hidden["rate"]
    assert isinstance(rate, dict)
    assert rate["hidden"] is True
    assert hidden["stance"] == Stance.none.value


def test_the_outlaw_has_its_own_stances_and_layer(timed: Connection) -> None:
    out = operator_timing.build(timed, TANGO, "all", "lotus", Weapon.outlaw)
    assert _windows(out)[0] == (0, 20, Stance.held_back, 0, 3)
    assert [r[1:] for r in out.layer.rows] == [[1, 24]]  # (2000, 0) on defense, 8 a game


# Odin positions are thin and Icebox has some off the minimap: the layer is empty, not read
def test_the_odin_has_stances_but_an_empty_layer(timed: Connection) -> None:
    out = operator_timing.build(timed, TANGO, "all", "lotus", Weapon.odin)
    assert _windows(out)[0] == (0, 20, Stance.forward, 3, 3)
    assert out.layer.rows == []


def test_the_marshal_without_positions_is_empty(timed: Connection) -> None:
    out = operator_timing.build(timed, TANGO, "all", "lotus", Weapon.marshal)
    assert [(w.stance, w.rate.n) for w in out.windows] == [(Stance.none, 0)] * 4
    assert out.layer.rows == []


# the Judge is layered like the Outlaw: 8 positions a game at (2000, 0) on defense fill one cell
def test_the_judge_has_its_own_stances_and_layer(tmp_path: Path) -> None:
    rows = build_db.tables()
    for g in KEPT:
        rows["abilities"] += [
            _ability(g, -10.0, "defender", 0.0, 0.0),
            _ability(g, -10.0, "attacker", 10000.0, 0.0),
            _ability(g, 50.0, "attacker", 5000.0, 5000.0),
            _ability(g, 50.0, "attacker", 5000.0, -5000.0),
        ]
        rows["sniper_positions"] += [_position(g, float(t), 2000.0, "judge") for t in range(8)]
    sites = ((4000.0, 0.0), (4000.0, 4000.0), (4000.0, -4000.0))
    rows["plants"] += [
        {"game_id": KEPT[i % 3], "round": 2, "t": 50.0, "team_id": TANGO, "x": x, "y": y}
        for x, y in sites
        for i in range(5)
    ]
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    try:
        with engine.connect() as conn:
            judge = operator_timing.build(conn, TANGO, "all", "lotus", Weapon.judge)
            default = operator_timing.build(conn, TANGO, "all", "lotus")
    finally:
        engine.dispose()
    assert _windows(judge)[0] == (0, 20, Stance.held_back, 0, 3)
    assert [r[1:] for r in judge.layer.rows] == [[1, 24]]
    assert default.layer.rows == []
