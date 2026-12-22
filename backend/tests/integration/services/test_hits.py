# Tango casts a Snake Bite in round 1 of the three kept Lotus maps (s1: g1 and g2, s2: g3) and in
# round 2 of g1; it hurts an enemy at (2000, 0) in round 1 of every map (two damage events in g1,
# one of them a Vandal shot), and in g1 round 2 at a place off the minimap.

import inspect
from typing import TYPE_CHECKING

import pytest

from support import build_db
from support.build_db import ACE, OSCAR, TANGO
from val_scout.core import minimaps
from val_scout.schemas.enums import Side
from val_scout.services import hits

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection


def _cast(game: str, rnd: int) -> dict:
    return {"game_id": game, "round": rnd, "t": 5.0, "player_id": ACE[0], "team_id": TANGO} | {
        "side": "attacker",
        "ability": "snake-bite",
        "x": 1000.0,
        "y": 0.0,
    }


def _damage(game: str, rnd: int, source: str, at: tuple[float, float]) -> dict:
    return {
        "game_id": game,
        "round": rnd,
        "t": 6.0,
        "attacker_id": ACE[0],
        "attacker_team": TANGO,
    } | {
        "victim_id": "9",
        "victim_team": OSCAR,
        "damage_source": source,
        "amount": 10,
        "vx": at[0],
        "vy": at[1],
    }


@pytest.fixture(scope="module")
def hurt(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    rows = build_db.tables()
    rows["casts"] = [_cast(g, 1) for g in ("g1", "g2", "g3")] + [_cast("g1", 2)]
    rows["damage_events"] = [_damage(g, 1, "snake-bite", (2000.0, 0.0)) for g in ("g1", "g2", "g3")]
    rows["damage_events"] += [
        _damage("g1", 1, "snake-bite", (2000.0, 0.0)),
        _damage("g1", 1, "vandal", (2000.0, 0.0)),
        _damage("g1", 2, "snake-bite", (900000.0, 0.0)),
        _damage("g2", 2, "snake-bite", (2000.0, 0.0)),  # no cast recorded in that round
    ]
    path: Path = tmp_path_factory.mktemp("hits") / "build.duckdb"
    engine = build_db.write(path, rows)
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def test_hit_cells_count_rounds_not_damage_events(hurt: Connection) -> None:
    (cell,) = hits.build(hurt, TANGO, "all", "lotus")
    assert cell.cell == minimaps.cell_of("lotus", 2000.0, 0.0)
    assert (cell.side, cell.ability) == (Side.attacker, "snake-bite")
    # 3 rounds with a hit of the 4 rounds with a cast; weapons and off-image hits are left out
    assert (cell.rounds.count, cell.rounds.total) == (3, 4)


def test_a_team_that_hurt_nobody_has_no_hit_cells(hurt: Connection) -> None:
    assert hits.build(hurt, OSCAR, "all", "lotus") == []


def test_hit_round_rows_do_not_carry_game_round_ids() -> None:
    source = inspect.getsource(hits)
    assert "datetime, str, str, frozenset[int]" in source
    assert 'f"{game}:{rnd}"' not in source
