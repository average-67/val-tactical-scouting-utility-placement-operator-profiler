# The player tier held out by event on the made-up spot league (support/synthetic.py): Tango's
# Killjoy spot is cast by one player in its first four maps; the fifth map is a later event.

from datetime import UTC, datetime
from typing import TYPE_CHECKING

from support import synthetic
from val_scout.evaluate.player_holdout import Played
from val_scout.evaluate.spots_player import of_map

if TYPE_CHECKING:
    from sqlalchemy import Connection


def day(i: int) -> datetime:
    return datetime(2025, 1 + i, 1, tzinfo=UTC)


def played() -> list[Played]:
    rows = []
    for i, game in enumerate(synthetic.T_GAMES):
        event = "cup" if i < 4 else "final"
        rows.append(Played(game, "T", f"s{i}", event, synthetic.MAP, day(i), "t1", "killjoy"))
    rows += [
        Played(g, "O1", f"o{i}", "cup", synthetic.MAP, day(i), "o1", "killjoy")
        for i, g in enumerate(synthetic.O_GAMES)
    ]
    return rows


def test_the_owner_casting_again_in_the_later_event_is_a_hit(spot_league: Connection) -> None:
    counts, maps = of_map(spot_league, synthetic.MAP, played())
    (test,) = counts  # the nanoswarm spot, a placeable on defense
    assert test == "spots_player_placeable"
    assert counts[test] == {"s4": [1, 1, 2, 2]}  # Oscar's two Killjoy maps both cast there early
    assert maps[test] == {"tg4"}


def test_every_later_series_has_the_league_baseline(spot_league: Connection) -> None:
    missed = Played("tg5", "T", "s5", "final", synthetic.MAP, day(5), "t1", "killjoy")
    counts, _ = of_map(spot_league, synthetic.MAP, [*played(), missed])
    assert counts["spots_player_placeable"] == {"s4": [1, 1, 2, 2], "s5": [0, 1, 2, 2]}


def test_a_later_map_where_the_owner_plays_another_agent_is_not_forecast(
    spot_league: Connection,
) -> None:
    rows = [r._replace(agent="sage") if r.game == "tg4" else r for r in played()]
    assert of_map(spot_league, synthetic.MAP, rows) == ({}, {})
