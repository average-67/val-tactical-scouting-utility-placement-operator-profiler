from typing import TYPE_CHECKING

from support import build_db
from support.build_db import OSCAR, TANGO
from val_scout.schemas.enums import BuyKind, Weapon
from val_scout.services.operator import holds as operator

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Connection, Engine

    from val_scout.core.evidence import Share


def xn(r: Share | None) -> tuple[int, int]:
    assert r is not None
    return r.count, r.total


def test_operator_rounds_per_side_buy_and_map(league: Connection) -> None:
    out = operator.build(league, TANGO, "all")
    assert out is not None
    # four maps: Bee holds it in round 2 (attack), Ace in round 4 (defense), both lost
    assert (xn(out.hold.attacker), xn(out.hold.defender)) == ((3, 8), (4, 8))
    assert {b: xn(r) for b, r in out.by_buy.items()} == {
        BuyKind.pistol: (0, 4),
        BuyKind.eco: (0, 0),
        BuyKind.half: (0, 4),
        BuyKind.full: (7, 8),
    }
    assert (xn(out.won_with), xn(out.won_without)) == ((0, 7), (8, 9))
    assert [(m.map, xn(m.hold)) for m in out.by_map] == [("lotus", (6, 12)), ("ascent", (1, 4))]


def test_gun_buys_and_the_league_figure_are_plain_shares(league: Connection) -> None:
    out = operator.build(league, TANGO, "all")
    assert out is not None
    assert out.gun_buys is not None
    # Tango holds it on half and full buys only, never in a pistol round; Oscar never holds it
    assert (xn(out.gun_buys.attacker), xn(out.gun_buys.defender)) == ((3, 8), (4, 8))
    assert (xn(out.league_hold.attacker), xn(out.league_hold.defender)) == ((0, 8), (0, 8))
    assert xn(out.league_gun_buys.attacker) == (0, 8)
    assert (xn(out.league_won_with), xn(out.league_won_without)) == ((0, 0), (8, 16))
    theirs = operator.build(league, OSCAR, "all")
    assert theirs is None or xn(theirs.league_hold.attacker) == (3, 8)


def test_operator_agents_count_rounds_held_on_any_map(league: Connection) -> None:
    expected = [("jett", 4, 7), ("omen", 2, 7), ("sova", 1, 7)]
    out = operator.build(league, TANGO, "all")
    assert out is not None
    assert [(a.agent, a.held.count, a.held.total) for a in out.by_agent] == expected

    lotus = operator.build(league, TANGO, "all", "lotus")
    assert lotus is not None
    assert [(a.agent, a.held.count, a.held.total) for a in lotus.by_agent] == [
        ("jett", 3, 6),
        ("omen", 2, 6),
        ("sova", 1, 6),
    ]


def test_operator_holders_and_first_duels(league: Connection) -> None:
    out = operator.build(league, TANGO, "cup-2025")
    assert out is not None
    assert out.main_holder == "Ace"  # 3 rounds each: ties by handle
    assert xn(out.changes_hands) == (3, 4)  # two holders on three of the four maps
    assert {m.map: xn(m.changes_hands) for m in out.by_map} == {"lotus": (3, 3), "ascent": (0, 1)}
    assert xn(out.opening_duels) == (0, 3)  # Dot kills the holder Bee first in round 2
    assert xn(out.league_opening_duels) == (0, 0)  # Oscar never holds it


def test_a_team_without_an_operator_has_no_holder(league: Connection) -> None:
    out = operator.build(league, OSCAR, "all")
    assert out is not None
    assert out.by_agent == []
    assert (out.main_holder, xn(out.changes_hands), xn(out.hold.attacker)) == (None, (0, 0), (0, 8))
    assert xn(out.league_opening_duels) == (0, 3)  # Tango's holders
    assert operator.build(league, TANGO, "nope") is None


# only the lineup can hold it: a leader who is not on the roster gives way to the next in line
def test_a_leader_outside_the_lineup_gives_way_to_the_runner_up(tmp_path: Path) -> None:
    data = build_db.tables()
    for row in data["loadouts"]:
        if (
            row["player_id"] == build_db.BEE[0]
            and row["round"] == 3
            and row["game_id"] in {"g1", "g2", "g3"}
        ):
            row["sniper"] = "operator"  # ahead of Ace
    data["rosters"] = [r for r in data["rosters"] if r["player_id"] != build_db.BEE[0]]
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert out is not None
    assert out.main_holder == "Ace"


def _operator_kill(game: str, rnd: int, killer: tuple[str, str], *, at: float | None) -> dict:
    row = {"game_id": game, "round": rnd, "t": 7.0, "killer_id": killer[0], "killer_team": TANGO}
    row |= {"victim_id": build_db.DOT[0], "victim_team": OSCAR, "weapon": "operator"}
    return row | ({"kx": at, "ky": at} if at is not None else {})


# a pickup is a round where a player with no Operator at the end of the buy phase killed with one
def test_pickups_count_operator_kills_by_a_player_who_did_not_hold_it(tmp_path: Path) -> None:
    data = build_db.tables()
    data["kills"] += [
        _operator_kill("g1", 3, build_db.ACE, at=10.0),  # pickup with a position
        _operator_kill("g2", 3, build_db.ACE, at=None),  # pickup without one
        _operator_kill("g1", 4, build_db.ACE, at=10.0),  # Ace holds it in round 4: not a pickup
    ]
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert out is not None
    assert xn(out.pickups) == (2, 3)
    assert out.pickups is not None


# no loadout row for the killer is an unknown state, not a player with no Operator
def test_a_killer_without_a_loadout_row_is_not_a_pickup(tmp_path: Path) -> None:
    data = build_db.tables()
    data["kills"].append(_operator_kill("g1", 3, build_db.ACE, at=10.0))
    data["loadouts"] = [
        r
        for r in data["loadouts"]
        if (r["game_id"], r["round"], r["player_id"]) != ("g1", 3, build_db.ACE[0])
    ]
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert out is not None
    assert xn(out.pickups) == (0, 1)


def test_no_operator_kills_no_pickups(league: Connection) -> None:
    out = operator.build(league, TANGO, "all")
    assert out is not None
    assert xn(out.pickups) == (0, 0)


def _with_weapon(tmp_path: Path, weapon: str) -> Engine:
    data = build_db.tables()
    for row in data["loadouts"]:
        if row["game_id"] == "g1" and row["round"] == 2 and row["player_id"] == build_db.BEE[0]:
            row["sniper"] = weapon
    return build_db.write(tmp_path / "build.duckdb", data)


# the other weapons read the loadout the same way, and the Operator's figures do not move
def test_another_weapon_counts_its_own_rounds(tmp_path: Path) -> None:
    engine = _with_weapon(tmp_path, "outlaw")
    try:
        with engine.connect() as conn:
            outlaw = operator.build(conn, TANGO, "all", None, Weapon.outlaw)
            marshal = operator.build(conn, TANGO, "all", None, Weapon.marshal)
            default = operator.build(conn, TANGO, "all")
            same = operator.build(conn, TANGO, "all", None, Weapon.operator)
    finally:
        engine.dispose()
    assert outlaw is not None
    assert marshal is not None
    assert default is not None
    assert (xn(outlaw.hold.attacker), xn(outlaw.hold.defender)) == ((1, 8), (0, 8))
    assert (xn(marshal.hold.attacker), xn(marshal.hold.defender)) == ((0, 8), (0, 8))
    assert marshal.main_holder is None
    assert default == same


def test_the_judge_counts_its_own_rounds(tmp_path: Path) -> None:
    engine = _with_weapon(tmp_path, "judge")
    try:
        with engine.connect() as conn:
            judge = operator.build(conn, TANGO, "all", None, Weapon.judge)
            outlaw = operator.build(conn, TANGO, "all", None, Weapon.outlaw)
    finally:
        engine.dispose()
    assert judge is not None
    assert outlaw is not None
    assert (xn(judge.hold.attacker), xn(judge.hold.defender)) == ((1, 8), (0, 8))
    assert (xn(outlaw.hold.attacker), xn(outlaw.hold.defender)) == ((0, 8), (0, 8))


def _block(b) -> dict:  # noqa: ANN001 (a player or agent row)
    return {
        "held": xn(b.held),
        "hold": (xn(b.hold.attacker), xn(b.hold.defender)),
        "won": (xn(b.won_with), xn(b.won_without)),
        "duels": xn(b.opening_duels),
    }


# the whole page counted for each holder: his rounds over the team's
def test_players_and_agents_carry_the_page_counted_for_them(league: Connection) -> None:
    out = operator.build(league, TANGO, "all")
    assert out is not None
    players = {p.player: _block(p) for p in out.by_player}
    assert players == {
        "Ace": {
            "held": (4, 7),
            "hold": ((0, 8), (4, 8)),
            "won": ((0, 4), (8, 12)),
            "duels": (0, 0),
        },
        "Bee": {
            "held": (3, 7),
            "hold": ((3, 8), (0, 8)),
            "won": ((0, 3), (8, 13)),
            "duels": (0, 3),  # Dot kills Bee first in round 2
        },
    }
    assert [p.player for p in out.by_player] == ["Ace", "Bee"]
    agents = {a.agent: _block(a) for a in out.by_agent}
    assert agents["jett"] == players["Ace"]  # Ace plays Jett on every map
    assert agents["omen"]["held"] == (2, 7)  # Bee on Omen on two maps; Sova is on one


def test_the_marshal_and_odin_keep_the_team_summary_only(tmp_path: Path) -> None:
    engine = _with_weapon(tmp_path, "odin")
    try:
        with engine.connect() as conn:
            odin = operator.build(conn, TANGO, "all", None, Weapon.odin)
    finally:
        engine.dispose()
    assert odin is not None
    assert (odin.by_agent, odin.by_player) == ([], [])


# maps 1-2 and 3+ of a series: Tango has 2 full buys a map (rounds 2 and 4), holds both on the
# early maps and only round 2 on map 3 and nothing on map 4 (Bee is not there)
def test_full_buy_holds_split_by_map_number(tmp_path: Path) -> None:
    rows = build_db.tables()
    number = {"g1": 1, "g2": 2, "g3": 3, "g4": 4}
    for table in ("games", "game_team"):
        for r in rows[table]:
            r["game_number"] = number[r["game_id"]]
    for r in rows["loadouts"]:
        if r["game_id"] in ("g3", "g4") and r["round"] == 4:
            r["sniper"] = None
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all")
            lotus = operator.build(conn, TANGO, "all", "lotus")
    finally:
        engine.dispose()
    assert out is not None
    assert lotus is not None
    assert out.by_map_number is not None
    assert (xn(out.by_map_number.early), xn(out.by_map_number.late)) == ((4, 4), (1, 4))
    assert lotus.by_map_number is not None
    assert (xn(lotus.by_map_number.early), xn(lotus.by_map_number.late)) == ((4, 4), (1, 2))
