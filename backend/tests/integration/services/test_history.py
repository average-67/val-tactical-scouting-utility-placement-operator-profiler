from typing import TYPE_CHECKING

from support.build_db import OSCAR, TANGO
from val_scout.schemas.common import GameRef
from val_scout.schemas.enums import HistoryHow, VetoAction, VetoWho, Weapon
from val_scout.schemas.spots import Spot, SpotsOut
from val_scout.services import history, rows
from val_scout.services.operator import holds

if TYPE_CHECKING:
    from sqlalchemy import Connection


def _stored(  # noqa: ANN202
    league: Connection,
    replayed: frozenset[str] = frozenset(),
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
    assert first.agents == ["jett", "omen"]
    assert first.their_agents == ["kayo"]
    assert (series.score.count, series.score.total, series.won) == (1, 2, False)


def test_a_series_with_a_replay_is_marked(league: Connection) -> None:
    key = "2025-01-01-oscar-tango"
    found = {m.key: m.replay for m in _stored(league, frozenset({key}))["tango"].matches}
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
    assert (everything.series_record.count, everything.series_record.total) == (2, 3)
    assert history.cut(stored, "2024").matches == []
    on_ascent = history.cut(stored, "all", map_name="ascent")
    assert [(s.key, [m.map for m in s.games]) for s in on_ascent.matches] == [
        ("2025-01-20-oscar-tango", ["ascent"])
    ]
    assert on_ascent.matches[0].score.total == 1
    both = history.cut(stored, "all", opponent="oscar", who=history.Who("yoru"))
    assert [m.map for s in both.matches for m in s.games] == ["lotus"]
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
