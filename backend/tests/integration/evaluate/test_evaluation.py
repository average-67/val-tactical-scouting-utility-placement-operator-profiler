from datetime import timedelta
from typing import TYPE_CHECKING

import pytest

from support.world import START, Side, World, three_team_league
from val_scout.core.numbers.evidence import Evidence
from val_scout.core.rules import FLAG_AGENT_TEST
from val_scout.evaluate import evaluation
from val_scout.evaluate.base.notes import habit_note
from val_scout.evaluate.habits import flags
from val_scout.evaluate.markdown import to_markdown
from val_scout.evaluate.spots import teams as spots_team
from val_scout.schemas.checks.evaluation import Evaluation, RepeatNote
from val_scout.schemas.enums import HabitKey, HabitTest
from val_scout.services.spots.cluster import Base, Cast
from val_scout.services.spots.find import Place

if TYPE_CHECKING:
    from conftest import Save
    from support.world import Open


@pytest.mark.parametrize(
    ("low", "evidence"),
    [(0.1, Evidence.repeats), (-1.0, Evidence.history), (None, Evidence.untested)],
)
def test_a_habits_verdict_is_its_measured_interval(low: float | None, evidence: Evidence) -> None:
    note = RepeatNote(
        statistic=HabitTest.correlation,
        teams=3,
        maps=9,
        value=low,
        low=low,
        high=low,
        baseline=None,
    )
    assert habit_note(HabitKey.trade, None, note).evidence is evidence


def test_the_newest_event_is_forecast_from_maps_before_its_start(store: Open) -> None:
    world = World()
    first, start, last, late = (
        world.game(Side("t"), Side("o"), event=event, when=START + timedelta(days=day))
        for day, event in ((1, "A"), (5, "B"), (20, "B"), (30, "A"))
    )
    earlier, later = spots_team.by_event(store(world, detail_only=True))[1]
    assert {game for game, team in earlier if team == "t"} == {first}
    assert {game for game, team in later if team == "t"} == {start, last}
    assert late not in {start, last}


def _spot(team: str, game: int) -> tuple[Cast, Base]:
    cast = Cast(team, game, 1, 5.0, 1, "attacker", "trapwire", 100.0, 100.0, "cypher", "recon")
    return cast, Base("cypher", game, 1, team, "attacker")


MINE = [_spot("t", game) for game in range(1, 5)]
SPLIT = ({(game, "t") for game in range(1, 5)}, {(5, "t")})


def test_a_later_map_without_a_cast_is_a_miss() -> None:
    found = [*MINE, _spot("o", 9)]
    later = Base("cypher", 5, 1, "t", "attacker")
    place = Place([c for c, _ in found], [*(b for _, b in found), later])
    earlier = SPLIT[0] | {(9, "o")}
    assert spots_team.seen_again(place, (earlier, SPLIT[1]))["own"] == {"t": [0, 1, 1.0, 1]}


def test_a_spot_whose_agent_is_not_played_later_is_not_scored() -> None:
    found = [*MINE, _spot("o", 9)]
    place = Place([c for c, _ in found], [b for _, b in found])
    assert spots_team.seen_again(place, SPLIT) == {"own": {}, "seen": {}, "standard": {}}


def test_the_operator_agent_share_is_of_the_rounds_held(store: Open) -> None:
    world, agents = World(), ("chamber", "jett", "omen", "killjoy", "raze")
    guns = {(number, 0): "operator" for number in range(2, 12)}
    guns |= {(number, 1): "operator" for number in range(2, 5)}
    for team, event, day in (("t", "A", 1), ("t", "B", 10), ("x", "B", 10)):
        when = START + timedelta(days=day)
        holder = Side(team, agents, guns=guns)
        world.game(holder, Side("o"), won="1" * 11, event=event, when=when)
    notes = {n.key: n for n in flags.Flags().run(store(world, detail_only=True))}
    hit = notes[FLAG_AGENT_TEST].hit
    assert hit is not None
    assert (hit.count, hit.total) == (13, 20)


@pytest.fixture(scope="module")
def whole(save: Save) -> Evaluation:
    return evaluation.run(save(three_team_league()), 2)


def test_the_whole_evaluation_scores_every_habit_and_prints(whole: Evaluation) -> None:
    assert Evaluation.model_validate_json(whole.model_dump_json()) == whole
    assert {n.key for n in whole.habit_notes} == {*HabitKey}
    assert "| pace | attacker |" in to_markdown(whole)


def test_results_without_round_detail_reach_the_counts_and_nothing_learned(
    save: Save, whole: Evaluation
) -> None:
    mixed = three_team_league()
    for day in range(6):
        when = START + timedelta(days=3 * day)
        mixed.game(Side("beta"), Side("gamma"), when=when, detail=False)
    found = evaluation.run(save(mixed), 2)
    learned = {"win_bands", "round_bands", "spots_own", "operator_curve"}
    assert found.model_dump(include=learned) == whole.model_dump(include=learned)
    assert len(found.agents) > len(whole.agents)


def test_only_the_calls_with_tuned_settings_or_a_timeline_skip_other_maps() -> None:
    assert {name for name, study in evaluation.STUDIES.items() if study.hackathon_only} == {
        "win_chance",
        "round_chance",
        "habits",
        "games",
        "utility_habits",
        "utility_places",
        "first_duels",
        "economy",
        "match_history",
        "leftovers",
        "aim",
    }
