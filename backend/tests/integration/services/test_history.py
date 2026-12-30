from typing import TYPE_CHECKING

from support import build_db
from support.build_db import ACE, DOT, OSCAR, TANGO
from val_scout.schemas.common import GameRef
from val_scout.schemas.enums import HistoryHow, RoundEnd, VetoAction, VetoWho, Weapon
from val_scout.schemas.spots import Spot, SpotsOut
from val_scout.services import history, rows
from val_scout.services.operator import holds

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Connection


def _stored(  # noqa: ANN202
    league: Connection,
    replayed: frozenset[tuple[str, str]] = frozenset(),
    reviewed: frozenset[tuple[str, str]] = frozenset(),
):
    return history.build(league, replayed, reviewed)


def test_a_series_key_is_the_date_and_both_slugs_never_an_id(league: Connection) -> None:
    keys = history.series_keys(league)
    assert sorted(keys.values()) == [
        "2025-01-01-oscar-tango",
        "2025-01-10-oscar-tango",
        "2025-01-20-oscar-tango",
    ]
    assert not set(keys) & set(keys.values())
    assert TANGO not in "".join(keys.values())


def test_each_team_has_its_series_newest_first_with_the_veto_from_its_side(
    league: Connection,
) -> None:
    tango = _stored(league)["tango"]
    assert [m.date for m in tango.matches] == ["2025-01-20", "2025-01-10", "2025-01-01"]
    first = tango.matches[-1]
    assert (first.opponent, first.event) == ("oscar", "Cup 2025")
    assert [(v.step, v.who, v.kind, v.map) for v in first.veto] == [
        (1, VetoWho.team, VetoAction.ban, "bind"),
        (2, VetoWho.opponent, VetoAction.ban, "haven"),
        (3, VetoWho.team, VetoAction.pick, "lotus"),
        (4, VetoWho.opponent, VetoAction.pick, "ascent"),
        (5, VetoWho.both, VetoAction.decider, "split"),
    ]
    oscar = _stored(league)["oscar"]
    assert [v.who for v in oscar.matches[-1].veto][:3] == [
        VetoWho.opponent,
        VetoWho.team,
        VetoWho.opponent,
    ]


def test_a_map_has_its_rounds_the_picker_and_the_agents_of_both_teams(league: Connection) -> None:
    series = _stored(league)["tango"].matches[-1]
    assert [m.map for m in series.games] == ["lotus", "lotus"]
    first = series.games[0]
    assert (first.won, first.picked_by) == (True, VetoWho.team)
    assert first.score.count <= first.score.total
    assert first.agents == ["astra", "jett", "omen", "sova", "viper"]
    assert first.their_agents == ["breach", "cypher", "kayo", "raze", "sage"]
    assert (series.score.count, series.score.total, series.won) == (1, 2, None)


def test_a_map_with_an_unknown_winner_is_nobodys_win(tmp_path: Path) -> None:
    found = build_db.tables()
    for r in found["game_team"]:
        if r["game_id"] in {"g2", "g3"}:  # g1 won and g2 unknown in one series, g3 a series alone
            r["won"] = None
    engine = build_db.write(tmp_path / "unknown.duckdb", found)
    with engine.connect() as conn:
        stored = {team: _stored(conn)[team] for team in ("tango", "oscar")}
    engine.dispose()
    for team, won in (("tango", True), ("oscar", False)):
        out = history.cut(stored[team], "all")
        assert [m.won for s in out.matches for m in s.games] == [won, None, won, None]
        for matches in (out.matches, stored[team].matches):
            assert [(s.score.count, s.score.total, s.won) for s in matches] == [
                (won, 1, won),
                (0, 0, None),
                (won, 1, won),
            ]
        assert (out.record.count, out.record.total) == (2 * won, 2)
        assert (out.series_record.count, out.series_record.total) == (2 * won, 2)


# an Open Access map has a lineup and no loadouts
def test_a_map_without_round_detail_has_its_agents(tmp_path: Path) -> None:
    found = build_db.tables()
    found["loadouts"] = [r for r in found["loadouts"] if r["game_id"] != "g2"]
    engine = build_db.write(tmp_path / "results_only.duckdb", found)
    with engine.connect() as conn:
        games = _stored(conn)["tango"].matches[-1].games
    engine.dispose()
    assert games[1].agents == games[0].agents == ["astra", "jett", "omen", "sova", "viper"]


def test_a_duel_has_its_kinds_of_kills_and_the_damage_each_way(tmp_path: Path) -> None:
    found = build_db.tables()
    ids = {"game_id": "g1", "damage_source": "vandal"}
    ace = {"attacker_id": ACE[0], "attacker_team": TANGO, "victim_id": DOT[0], "victim_team": OSCAR}
    dot = {"attacker_id": DOT[0], "attacker_team": OSCAR, "victim_id": ACE[0], "victim_team": TANGO}
    found["damage_events"] = [
        ids | ace | {"round": 1, "amount": 30},
        ids | ace | {"round": 3, "amount": 150},
        ids | dot | {"round": 1, "amount": 140},
    ]
    engine = build_db.write(tmp_path / "duels.duckdb", found)
    try:
        with engine.connect() as conn:
            stored = _stored(conn)
    finally:
        engine.dispose()
    mine, theirs = (
        {
            (d.player, d.against): d.model_dump(exclude={"player", "against"})
            for d in stored[team].matches[-1].games[0].duels
        }
        for team in ("tango", "oscar")
    )
    assert mine["Ace", "Dot"] == {
        "kills": 1,
        "deaths": 1,
        "first_kills": 1,
        "first_deaths": 1,
        "operator_kills": 0,
        "operator_deaths": 0,
        "trade_kills": 0,
        "trade_deaths": 0,
        "damage": 180,
        "damage_taken": 140,
    }
    assert (mine["Bee", "Dot"]["trade_kills"], theirs["Dot", "Bee"]["trade_deaths"]) == (1, 1)
    assert (theirs["Dot", "Ace"]["damage"], theirs["Dot", "Ace"]["damage_taken"]) == (140, 180)


def test_a_series_with_a_replay_is_marked(league: Connection) -> None:
    key = "2025-01-01-oscar-tango"
    found = {m.key: m.replay for m in _stored(league, frozenset({("tango", key)}))["tango"].matches}
    assert found == {key: True, "2025-01-10-oscar-tango": False, "2025-01-20-oscar-tango": False}


def test_a_series_with_review_lines_is_marked(league: Connection) -> None:
    key = "2025-01-10-oscar-tango"
    stored = _stored(league, reviewed=frozenset({("tango", key)}))
    found = {m.key: m.review for m in stored["tango"].matches}
    assert found == {key: True, "2025-01-01-oscar-tango": False, "2025-01-20-oscar-tango": False}
    assert not any(m.review for m in stored["oscar"].matches)  # the review is Tango's alone


def test_every_map_knows_its_windows(league: Connection) -> None:
    stored = _stored(league)["tango"]
    assert all({"all", "2025"} <= set(w) for w in stored.windows.values())
    assert len(stored.windows) == 4


def test_the_window_sets_the_score_and_the_other_cuts_only_choose_the_maps(
    league: Connection,
) -> None:
    stored = _stored(league)["tango"]
    everything = history.cut(stored, "all")
    assert (everything.record.count, everything.record.total) == (3, 4)
    # the level series counts for neither
    assert (everything.series_record.count, everything.series_record.total) == (2, 2)
    assert history.cut(stored, "2024").matches == []
    on_ascent = history.cut(stored, "all", map_name="ascent")
    assert [(s.key, [m.map for m in s.games]) for s in on_ascent.matches] == [
        ("2025-01-20-oscar-tango", ["ascent"])
    ]
    assert on_ascent.matches[0].score.total == 1
    both = history.cut(stored, "all", opponent="oscar", who=history.Who("yoru"))
    assert [m.map for s in both.matches for m in s.games] == ["ascent", "lotus"]
    assert history.cut(stored, "all", opponent="nobody").matches == []
    either = history.cut(stored, "all", who=history.Who("kayo"))
    assert either.record.total == 4  # either side's agents count


def test_how_lists_the_maps_the_team_itself_played_or_held_with_the_agent(
    league: Connection,
) -> None:
    stored = _stored(league)["tango"]
    everything = [m for s in stored.matches for m in s.games]
    for agent in ("jett", "omen", "yoru", "kayo"):
        played = history.cut(stored, "all", who=history.Who(agent, HistoryHow.played))
        assert played.record.total == sum(agent in m.agents for m in everything)
    for map_name in (None, "lotus"):
        op = holds.build(league, TANGO, "all", map_name)
        assert op is not None
        assert op.last_holder
        for h in op.last_holder:
            who = history.Who(h.agent, HistoryHow.held)
            assert history.cut(stored, "all", map_name=map_name, who=who).record.total == (
                h.maps.count
            )
    for who in (
        history.Who("yoru", HistoryHow.held),
        history.Who("jett", HistoryHow.held, Weapon.odin),
    ):
        assert history.cut(stored, "all", who=who).matches == []


def test_the_teams_are_the_slugs_of_the_build(league: Connection) -> None:
    assert set(_stored(league)) == set(rows.team_ids(league)) == {"tango", "oscar"}
    assert OSCAR not in set(history.series_keys(league))


def test_the_game_refs_keep_the_maps_of_a_row(league: Connection) -> None:
    stored = _stored(league)["tango"]
    ref = GameRef(date="2025-01-10", opponent="oscar", game_number=0)
    only = history.cut(stored, "all", games=frozenset({ref}))
    assert [(s.key, [m.date for m in s.games]) for s in only.matches] == [
        ("2025-01-10-oscar-tango", ["2025-01-10"])
    ]
    assert history.cut(stored, "all", games=frozenset()).matches == []
    spot = Spot.model_construct(cell=7, ability="smoke", games=[ref])
    other = Spot.model_construct(cell=8, ability="smoke", games=[])
    found = SpotsOut.model_construct(spots=[spot, other], abilities=[])
    assert history.spot_games(found, 7, None) == {ref}
    assert history.spot_games(found, 7, "flash") == frozenset()


def test_each_map_lists_its_rounds_with_the_winner_and_no_chance_on_a_small_league(
    league: Connection,
) -> None:
    played = _stored(league)["tango"].matches[-1].games[0]
    assert [r.number for r in played.rounds] == list(range(1, len(played.rounds) + 1))
    assert played.rounds
    assert {r.winner for r in played.rounds} <= {"team", "opponent"}
    # the fixture league is far under the model's floors: no chance, nothing turning
    assert all(r.chance_before is None and not r.turning for r in played.rounds)


def test_a_round_ends_the_same_way_for_both_teams(tmp_path: Path) -> None:
    found = build_db.tables()
    kinds = {1: "opponentEliminated", 2: "bombExploded", 3: "bombDefused"}
    for r in found["team_round"]:
        r["win_type"] = kinds.get(r["round"]) if r["won"] else None
    engine = build_db.write(tmp_path / "ends.duckdb", found)
    with engine.connect() as conn:
        stored = _stored(conn)
    engine.dispose()
    attack, defence = ["attacker"] * 2, ["defender"] * 2
    for team, sides in (("tango", attack + defence), ("oscar", defence + attack)):
        played = stored[team].matches[-1].games[0].rounds
        assert [r.side for r in played] == sides
        assert [r.ended for r in played] == [
            RoundEnd.elimination,
            RoundEnd.spike,
            RoundEnd.defuse,
            None,
        ]


def test_a_map_has_the_teams_five_most_cast_abilities(tmp_path: Path) -> None:
    found = build_db.tables()

    def cast(ability: str, *rounds: int, team: str = TANGO, slot: str = "ABILITY_1") -> None:
        found["casts"] += [
            {"game_id": "g1", "round": r, "t": -5.0, "team_id": team, "player_id": "p1"}
            | {"ability": ability, "agent": "jett", "slot": slot}
            for r in rounds
        ]

    cast("dark-cover", 1, 1, 2, 3)
    cast("shear", 1, 1, 2)
    cast("arc-rose", 1, 2, 3)
    cast("cloudburst", 4)
    cast("blade-storm", 4, slot="ULTIMATE")
    cast("cyber-cage", 4)
    cast("tailwind", 1, 1, 1, 1, 1, 1)
    cast("stars", 1, 1, 1, 1, 1, 1, slot="PASSIVE")
    cast("haunt", 1, 2, 3, 4, 4, 4, team=OSCAR)
    engine = build_db.write(tmp_path / "casts.duckdb", found)
    with engine.connect() as conn:
        games = _stored(conn)["tango"].matches[-1].games
    engine.dispose()
    assert [(u.ability, u.casts, u.rounds.count, u.rounds.total) for u in games[0].utility] == [
        ("dark-cover", 4, 3, 4),
        ("arc-rose", 3, 3, 4),
        ("shear", 3, 2, 4),
        ("blade-storm", 1, 1, 4),
        ("cloudburst", 1, 1, 4),
    ]
    assert games[1].utility == []
