from datetime import UTC, datetime

from val_scout.core.points import Point
from val_scout.services.ledger import GameInfo
from val_scout.services.spots.aim import AimIndex, aim_line
from val_scout.services.spots.cluster import Cast

X = (1.0, 0.0, 0.0)
Y = (0.0, 1.0, 0.0)
AT = Point(3000.0, 3000.0)
START = datetime(2025, 1, 1, tzinfo=UTC)


def _info(games: int) -> GameInfo:
    names = [f"g{i}" for i in range(games)]
    return GameInfo(
        {g: f"s{g}" for g in names}, dict.fromkeys(names, "e"), {"e": START}, {}, {}, {}
    )


def _league(views: list[tuple[str, tuple[float, float, float]]]) -> AimIndex:
    index = AimIndex()
    for team, view in views:
        found = Cast(
            team, "g", 1, 5.0, "p", "attacker", "recon-bolt", AT.x, AT.y, None, None, "recon"
        )
        index[("recon-bolt", 8, 8)].append(found._replace(view=view))
    return index


def _line(views, index: AimIndex | None = None):  # noqa: ANN001, ANN202
    return aim_line(
        "lotus", ("recon-bolt", AT), views, (lambda: index or AimIndex(), "T"), _info(len(views))
    )


def test_four_casts_from_three_series_aimed_alike_make_a_line() -> None:
    line = _line([("g0", X), ("g1", X), ("g2", X), ("g2", X)])
    assert line is not None
    assert (line.within.count, line.within.total, line.steady, line.league) == (4, 4, 1.0, None)


def test_too_few_casts_or_series_or_a_loose_aim_make_none() -> None:
    assert _line([("g0", X), ("g1", X), ("g2", X)]) is None
    assert _line([("g0", X), ("g0", X), ("g1", X), ("g1", X)]) is None
    assert _line([("g0", X), ("g1", Y), ("g2", X), ("g3", Y)]) is None


def test_the_league_share_needs_ten_casts_from_three_teams() -> None:
    views = [("g0", X), ("g1", X), ("g2", X), ("g3", X)]
    few = _league([(f"X{i}", X) for i in range(9)])
    line = _line(views, few)
    assert line is not None
    assert line.league is None
    many = _league([(f"X{i % 3}", X if i % 2 else Y) for i in range(12)])
    line = _line(views, many)
    assert line is not None
    assert line.league
    assert (line.league.count, line.league.total) == (6, 12)
