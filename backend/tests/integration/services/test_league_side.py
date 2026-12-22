# The league beside a team's figure: the games the team did not play, both sides. A league of four
# teams must give Tango the league it would have without Tango's games.

from typing import TYPE_CHECKING

import pytest

from support import build_db, synthetic
from support.build_db import ACE, BEE, OSCAR, TANGO
from val_scout.core.evidence import Share
from val_scout.schemas.enums import HabitKey, Side
from val_scout.services import fights, habits, overview, rows, spike, traits
from val_scout.services.operator import holds, timing
from val_scout.services.spots import build as spots

if TYPE_CHECKING:
    from collections import Counter
    from collections.abc import Callable, Iterator
    from pathlib import Path
    from typing import Any

    from sqlalchemy import Connection

MIKE, NOVEMBER = "300", "400"
TEAM_COLUMNS = {"team_id", "opp_id", "killer_team", "victim_team"}


def _rename(row: dict[str, Any], names: dict[str, str], prefix: str) -> None:
    for column in {"game_id", "series_id"} & row.keys():
        row[column] = prefix + row[column]
    for column in TEAM_COLUMNS & row.keys():
        row[column] = names.get(row[column], row[column])
    if "team_name" in row:
        row["team_name"] = row["team_id"]


def _tables(names: dict[str, str], prefix: str) -> dict[str, list[dict[str, Any]]]:
    rows_ = build_db.tables()
    for row in (*rows_["game_team"], *rows_["team_round"]):
        row["opp_id"] = OSCAR if row["team_id"] == TANGO else TANGO
    for row in rows_["loadouts"]:
        row["items"] = "vandal"
    rows_["sniper_positions"] = [
        {"game_id": g, "round": 4, "t": 5.0, "player_id": ACE[0], "team_id": TANGO}
        | {"weapon": "operator", "x": 6000.0, "y": 0.0}
        for g in ("g1", "g2", "g3")
    ]
    for g in ("g1", "g2", "g3"):
        for t, side, x, y in (
            (-10.0, "defender", 0.0, 0.0),
            (-10.0, "attacker", 10000.0, 0.0),
            (50.0, "attacker", 5000.0, 5000.0),
            (50.0, "attacker", 5000.0, -5000.0),
        ):
            rows_["abilities"].append(
                {"game_id": g, "round": 1, "t": t, "player_id": ACE[0], "team_id": TANGO}
                | {"side": side, "ability": "smoke", "x": x, "y": y}
            )
    for row in rows_["plants"]:
        row |= {"team_id": TANGO, "x": 4000.0, "y": 0.0, "player_id": ACE[0]}
    for row in (r for found in rows_.values() for r in found):
        _rename(row, names, prefix)
    return rows_


# Tango and Oscar as in `build_db`; Mike and November the same; Mike against Oscar once more
def _world(path: Path, *worlds: tuple[dict[str, str], str]) -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {}
    for names, prefix in worlds:
        for name, found in _tables(names, prefix).items():
            out.setdefault(name, []).extend(found)
    build_db.write(path, out).dispose()
    return out


REST = (({TANGO: MIKE, OSCAR: NOVEMBER}, "m"), ({TANGO: MIKE}, "o"))


@pytest.fixture(scope="module")
def worlds(tmp_path_factory: pytest.TempPathFactory) -> Iterator[tuple[Connection, Connection]]:
    root = tmp_path_factory.mktemp("league")
    _world(root / "all.duckdb", ({}, ""), *REST)
    _world(root / "rest.duckdb", *REST)
    whole = build_db.connect(root / "all.duckdb", read_only=False)
    rest = build_db.connect(root / "rest.duckdb", read_only=False)
    with whole.connect() as a, rest.connect() as b:
        yield a, b
    whole.dispose()
    rest.dispose()


@pytest.mark.parametrize("window", ["all", "2025", "cup-2025"])
@pytest.mark.parametrize(
    "read",
    [
        habits.counts,
        overview.side_buys,
        overview.buy_rounds,
        holds.league_sums,
        holds.tier_sums,
        holds.openings,
        fights.held_guns,
    ],
)
def test_the_league_is_what_is_left_without_the_teams_games(
    worlds: tuple[Connection, Connection],
    read: Callable[[Connection], dict[tuple, Counter]],
    window: str,
) -> None:
    whole, rest = (read(conn) for conn in worlds)
    slices = [k[2:] for k in rest if k[:2] == ("", window)]
    assert slices
    for at in slices:
        assert rows.league(whole, TANGO, window, *at) == +rest["", window, *at]
        # Oscar also played Mike: those games are his too
        assert (
            rows.league(whole, OSCAR, window, *at).total()
            < rows.league(whole, TANGO, window, *at).total()
        )


def test_the_spike_operator_and_survival_leagues_leave_the_games_out(
    worlds: tuple[Connection, Connection],
) -> None:
    whole, rest = worlds
    for side in (Side.attacker, Side.defender):
        every = spike.tallies(rest)["all", "lotus", side].values()
        league = spike._league(spike.tallies(whole), TANGO, "all", "lotus", side)  # noqa: SLF001
        assert (league.rounds, league.plants) == (
            sum(t.rounds for t in every),
            sum(t.plants for t in every),
        )
    assert (
        timing.build(whole, TANGO, "all", "lotus").league
        == timing.build(rest, TANGO, "all", "lotus").league
    )
    found = traits.operator_survival(whole, TANGO, "all", BEE[0])
    assert found is not None
    assert found.league is not None
    every = traits.operator_survived(rest)["all"].over(traits.OPERATOR)
    assert (found.league.count, found.league.total) == every


# a pistol round has one winner: over whole games the league wins half of them
def test_the_leagues_pistol_share_is_one_half(worlds: tuple[Connection, Connection]) -> None:
    out = habits.build(worlds[0], TANGO, "all")
    pistol = next(h for h in out.habits if h.key == HabitKey.pistol)
    assert pistol.league is not None
    assert 2 * pistol.league.count == pistol.league.total > 0


# Oscar's Killjoy joins the team's own games and casts at the spot in every round
def test_an_opponents_casts_in_the_teams_games_stay_out_of_a_spots_league(tmp_path: Path) -> None:
    data = synthetic.tables()
    mine = {"game_id": "tg0"}
    for name in ("team_round", "loadouts"):
        data[name] += [
            r | mine for r in data[name] if r["team_id"] == "O1" and r["game_id"] == "og0"
        ]
    data["game_team"] += [
        r | mine for r in data["game_team"] if r["team_id"] == "O1" and r["game_id"] == "og0"
    ]
    data["casts"] += [
        c | mine for c in data["casts"] if c["team_id"] == "O1" and c["game_id"] == "og0"
    ]
    for row in data["game_team"]:
        row |= {"map": synthetic.MAP, "event": "Cup 2025"}
    engine = build_db.write(tmp_path / "build.duckdb", data)
    with engine.connect() as conn:
        out = spots.build(conn, "T", "all", synthetic.MAP)
    engine.dispose()
    assert out is not None
    swarm = next(s for s in out.spots if s.ability == "nanoswarm")
    assert swarm.league == Share(count=8, total=20)  # two games of O1, as without that game
