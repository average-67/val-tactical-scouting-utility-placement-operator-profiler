from typing import TYPE_CHECKING

from support import build_db
from support.build_db import OSCAR, TANGO
from val_scout.core.weapons import WeaponTier
from val_scout.schemas.enums import Weapon
from val_scout.services.operator import holds as operator

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine


def _write(tmp_path: Path, extra: dict[tuple[str, int, str], str]) -> Engine:
    data = build_db.tables()
    for row in data["loadouts"]:
        held = ",operator" if row["sniper"] else ""
        row["items"] = extra.get((row["game_id"], row["round"], row["player_id"]), "classic") + held
    return build_db.write(tmp_path / "build.duckdb", data)


def test_tiers_count_rounds_with_a_primary_weapon_of_each_tier(tmp_path: Path) -> None:
    # g1 round 1: Ace a Vandal and Bee a Spectre; every other round the sidearm and the Operator
    engine = _write(
        tmp_path,
        {("g1", 1, build_db.ACE[0]): "classic,vandal", ("g1", 1, build_db.BEE[0]): "spectre"},
    )
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all")
            theirs = operator.build(conn, OSCAR, "all")
            outlaw = operator.build(conn, TANGO, "all", weapon=Weapon.outlaw)
    finally:
        engine.dispose()
    assert out is not None
    assert theirs is not None
    assert outlaw is not None
    got = {t.tier: t for t in out.tiers}
    assert [t.tier for t in out.tiers] == [
        WeaponTier.sidearm,
        WeaponTier.sniper,
        WeaponTier.rifle,
        WeaponTier.smg,
    ]
    rifle = got[WeaponTier.rifle]
    assert (rifle.held.count, rifle.held.total) == (1, 16)
    assert (rifle.won.count, rifle.won.total) == (1, 1)  # the won pistol round
    assert (rifle.by_side.attacker.count, rifle.by_side.attacker.total) == (1, 8)
    assert (rifle.by_side.defender.count, rifle.by_side.defender.total) == (0, 8)
    assert (got[WeaponTier.sniper].held.count, got[WeaponTier.sniper].held.total) == (7, 16)
    assert (
        got[WeaponTier.sidearm].held.count == 14
    )  # not g1 round 1, nor g4 round 4 (Ace alone with the Operator)
    assert (got[WeaponTier.rifle].league_held.count, got[WeaponTier.rifle].league_held.total) == (
        0,
        16,
    )
    assert [(t.tier, t.league_held.count) for t in theirs.tiers] == [
        (WeaponTier.sidearm, 14)
    ]  # a tier only shows when the team bought it
    assert outlaw.tiers == []
