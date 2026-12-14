# Spots over a made-up league (support/synthetic.py) in a build database: team and league counted
# the same way.

from typing import TYPE_CHECKING

from support import build_db, synthetic
from val_scout.core import callouts
from val_scout.core.evidence import Evidence
from val_scout.core.floor import GRID
from val_scout.core.minimaps import cell_of
from val_scout.dao import run_cache
from val_scout.schemas.enums import Side
from val_scout.services.spots import build as spots

if TYPE_CHECKING:
    from pathlib import Path

    import pytest
    from sqlalchemy import Connection

    from val_scout.core.evidence import Rate
    from val_scout.schemas.spots import Spot


def xn(r: Rate) -> tuple[int, int]:
    return r.x, r.n


def by_ability(spot_league: Connection) -> dict[str, list[Spot]]:
    out = spots.build(spot_league, "T", "all", synthetic.MAP)
    assert out is not None
    found: dict[str, list[Spot]] = {}
    for spot in out.spots:
        found.setdefault(spot.ability, []).append(spot)
    return found


def test_team_and_league_count_the_same_radius_around_a_real_cast(spot_league: Connection) -> None:
    (main, edge) = by_ability(spot_league)["nanoswarm"]
    assert main.cell == cell_of(synthetic.MAP, 1000.0, 1000.0)  # a cast, not a median of x and y
    assert (main.rounds.x, main.rounds.n) == (45, 50)  # 3.0 and 3.4 m count, 3.6 m does not
    # 3.49 m counts for the league too; its base is O1's Killjoy rounds, not O2's Sage rounds
    assert (main.league.x, main.league.n) == (8, 20)
    assert (edge.cell, edge.rounds.x) == (cell_of(synthetic.MAP, 1000.0, 1360.0), 5)


# a spot reads as the nearest named area of its map; none within reach: null
def test_a_spot_carries_the_callout_nearest_to_it(
    spot_league: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    here = divmod(cell_of(synthetic.MAP, 1000.0, 1000.0), GRID)
    monkeypatch.setitem(callouts.PLACES, synthetic.MAP, [("North site", *here)])
    monkeypatch.setitem(callouts.SPAWNS, synthetic.MAP, (("Attacker spawn", 0, 0),) * 2)
    found = by_ability(spot_league)
    assert found["nanoswarm"][0].callout == "North site"
    assert all(
        s.callout == callouts.near(synthetic.MAP, s.cell) for ss in found.values() for s in ss
    )
    assert any(s.callout is None for ss in found.values() for s in ss)


def test_spots_hold_one_ability_and_its_agent(spot_league: Connection) -> None:
    found = by_ability(spot_league)
    toxic = found["toxic-screen"][0]
    assert (toxic.agent, toxic.side, toxic.players) == ("viper", "defender", ["T2"])
    assert (toxic.rounds.x, toxic.rounds.n) == (20, 50)  # its own rounds, not the nanoswarm's
    assert found["nanoswarm"][0].agent == "killjoy"


def test_only_a_setup_can_be_their_habit(spot_league: Connection) -> None:
    found = by_ability(spot_league)
    nano, turret = found["nanoswarm"][0], found["turret"][0]
    assert (nano.evidence, nano.test, nano.median_t) == (
        Evidence.repeats,
        "spots_player_placeable",
        3.0,
    )
    assert (xn(nano.maps), xn(nano.early)) == ((5, 5), (45, 45))  # in every map; all at 3 s
    assert (turret.evidence, turret.test, turret.median_t) == (
        Evidence.history,
        None,
        60.0,
    )  # cast at 60 s: no setup
    assert (xn(turret.maps), xn(turret.early)) == ((5, 5), (0, 50))


# a setup habit all of whose casts are one named player's is a player habit: the owner is named,
# the test is the player test (the placeable one for a placeable on defense)
def test_a_setup_cast_by_one_player_names_its_owner(spot_league: Connection) -> None:
    found = by_ability(spot_league)
    nano, turret, toxic = found["nanoswarm"][0], found["turret"][0], found["toxic-screen"][0]
    assert nano.owner == "T1"
    assert (turret.owner, toxic.owner) == (None, None)  # not a setup habit
    assert all(s.owner is None for s in found["nanoswarm"][1:])


def test_a_player_habit_that_is_not_a_placeable_has_the_general_player_test(
    spot_league: Connection,
) -> None:
    p = spots.place(spot_league, "all", synthetic.MAP)
    cls = {"nanoswarm": "smoke", "turret": "placeable", "toxic-screen": "smoke"}
    own = spots.Own(spots.casts_by_team(p.casts)["T"], cls)
    found = {}
    for s, _ in spots.side_spots(p, "T", Side.defender, synthetic.MAP, own):
        found.setdefault(s.ability, s)  # the busiest spot of each ability first
    assert (found["nanoswarm"].owner, found["nanoswarm"].test) == ("T1", "spots_player")


# two named players casting at one spot: no owner, the team habit stands
def test_a_spot_cast_by_two_players_has_no_owner(spot_league: Connection) -> None:
    p = spots.place(spot_league, "all", synthetic.MAP)
    mine = [
        c._replace(player="T2") if c.ability == "nanoswarm" and c.round == 1 else c
        for c in spots.casts_by_team(p.casts)["T"]
    ]
    cls = {"nanoswarm": "placeable", "turret": "placeable", "toxic-screen": "smoke"}
    found = {}
    for s, _ in spots.side_spots(p, "T", Side.defender, synthetic.MAP, spots.Own(mine, cls)):
        found.setdefault(s.ability, s)
    assert (found["nanoswarm"].owner, found["nanoswarm"].test) == (None, "spots_own")


def test_each_spot_keeps_its_centre_in_centimetres_for_the_export(spot_league: Connection) -> None:
    p = spots.place(spot_league, "all", synthetic.MAP)
    cls = {"nanoswarm": "placeable", "turret": "placeable", "toxic-screen": "smoke"}
    own = spots.Own(spots.casts_by_team(p.casts)["T"], cls)
    found = spots.side_spots(p, "T", Side.defender, synthetic.MAP, own)
    assert ("nanoswarm", (1000.0, 1000.0)) in {(s.ability, c) for s, c in found}
    assert all(s.cell == cell_of(synthetic.MAP, *c) for s, c in found)


def test_the_ability_table_counts_the_team_rounds(spot_league: Connection) -> None:
    out = spots.build(spot_league, "T", "all", synthetic.MAP)
    assert out is not None
    table = {(a.ability, a.agent): (a.cls, a.uses.x, a.rounds.x, a.rounds.n) for a in out.abilities}
    assert table == {
        ("nanoswarm", "killjoy"): ("placeable", 50, 50, 50),
        ("turret", "killjoy"): ("placeable", 50, 50, 50),
        ("toxic-screen", "viper"): ("smoke", 20, 20, 50),
    }
    assert [a.ability for a in out.abilities] == ["nanoswarm", "turret", "toxic-screen"]
    assert {a.top_player for a in out.abilities} == {"T1", "T2"}


def test_ability_round_counts_ignore_casts_without_a_decided_round(tmp_path: Path) -> None:
    rows = synthetic.tables()
    for row in rows["game_team"]:
        row |= {"map": synthetic.MAP, "event": "Cup 2025"}
    turret = next(c for c in rows["casts"] if c["team_id"] == "T" and c["ability"] == "turret")
    rows["casts"].append(turret | {"round": 11})
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    run_cache.clear()
    try:
        with engine.connect() as conn:
            out = spots.build(conn, "T", "all", synthetic.MAP)
    finally:
        engine.dispose()
        run_cache.clear()

    assert out is not None
    turret_row = next(a for a in out.abilities if a.ability == "turret")
    assert (turret_row.rounds.x, turret_row.rounds.n) == (50, 50)


def test_each_team_has_its_own_spots(spot_league: Connection) -> None:
    out = spots.build(spot_league, "O1", "all", synthetic.MAP)
    assert out is not None
    # O1's densest cast is 3.49 m off: rounds 1-6 of both maps fall within 3.5 m of it
    assert [(s.ability, s.rounds.x, s.rounds.n) for s in out.spots] == [("nanoswarm", 12, 20)]
    o2 = spots.build(spot_league, "O2", "all", synthetic.MAP)
    assert o2 is not None
    # the orb spot is used in 3 rounds of one map: under the floor, left out
    assert (o2.spots, [a.uses.x for a in o2.abilities]) == ([], [5])
    nothing = spots.build(spot_league, "T", "all", "lotus")  # a map the league never played
    assert nothing is not None
    assert nothing.spots == []


# a player with under 2 kept maps is not on the players answer, so never named
def test_a_player_under_the_floor_is_not_named(
    spot_league: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(spots, "pools", lambda _conn: {})
    run_cache.clear()
    try:
        out = spots.build(spot_league, "T", "all", synthetic.MAP)
    finally:
        run_cache.clear()
    assert out is not None
    assert all(s.players == [] for s in out.spots)
    assert {a.top_player for a in out.abilities} == {None}
