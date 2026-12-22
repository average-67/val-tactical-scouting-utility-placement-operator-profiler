from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from support import build_db
from val_scout.core.evidence import Evidence
from val_scout.dao.build_schema import metadata
from val_scout.evaluate import angles as angle_evaluation
from val_scout.evaluate.bootstrap import resampled
from val_scout.services import angles, rows

if TYPE_CHECKING:
    from pathlib import Path

    from val_scout.schemas.evaluation import FeatureNote


SOURCE = (6000.0, 0.0)
OWN_ANGLE = (2000.0, 0.0)
LEAGUE_ANGLE = (8000.0, 0.0)
CHANGED_ANGLE = (4000.0, 0.0)


def _tables() -> dict[str, list[dict[str, Any]]]:
    return {name: [] for name in metadata.tables}


def _game(
    data: dict[str, list[dict[str, Any]]],
    game: str,
    team: str,
    *,
    event: str,
    series: str,
    day: int,
) -> None:
    data["game_team"].append(
        {
            "game_id": game,
            "series_id": series,
            "map": "lotus",
            "patch": "11.0",
            "started_at": datetime(2025, 1, day, tzinfo=UTC),
            "event": event,
            "team_id": team,
            "team_name": team,
            "opp_id": f"opponent-{team}",
            "opp_name": f"opponent-{team}",
            "won": True,
        }
    )


def _kills(
    data: dict[str, list[dict[str, Any]]],
    game: str,
    team: str,
    *,
    event: str,
    series: str,
    day: int,
    victims: list[tuple[float, float]],
) -> None:
    _game(data, game, team, event=event, series=series, day=day)
    for rnd, (vx, vy) in enumerate(victims, 1):
        data["team_round"].append(
            {"game_id": game, "round": rnd, "team_id": team, "side": "defender"}
        )
        data["kills"].append(
            {
                "game_id": game,
                "round": rnd,
                "t": float(rnd),
                "killer_id": f"killer-{team}",
                "killer_team": team,
                "victim_id": f"victim-{team}",
                "victim_team": f"opponent-{team}",
                "weapon": "operator",
                "kx": SOURCE[0],
                "ky": SOURCE[1],
                "vx": vx,
                "vy": vy,
            }
        )


def _angle_data(*, repeat: bool) -> dict[str, list[dict[str, Any]]]:
    data = _tables()
    for index in range(3):
        _kills(
            data,
            f"t-history-{index}",
            "T",
            event="Event A",
            series=f"t-history-{index}",
            day=index + 1,
            victims=[OWN_ANGLE] * 5,
        )
    for index, (team, count) in enumerate((("L1", 4), ("L2", 3), ("L3", 3)), 4):
        _kills(
            data,
            f"{team}-history",
            team,
            event="Event A",
            series=f"{team}-history",
            day=index,
            victims=[LEAGUE_ANGLE] * count,
        )
    for index in range(3):
        series = f"t-next-{index}"
        if repeat and index == 0:
            _kills(
                data,
                f"t-next-{index}-repeat",
                "T",
                event="Event B",
                series=series,
                day=20 + index,
                victims=[OWN_ANGLE] * 2,
            )
            _kills(
                data,
                f"t-next-{index}-change",
                "T",
                event="Event B",
                series=series,
                day=20 + index,
                victims=[CHANGED_ANGLE] * 2,
            )
        else:
            victim = OWN_ANGLE if repeat else CHANGED_ANGLE
            _kills(
                data,
                f"t-next-{index}",
                "T",
                event="Event B",
                series=series,
                day=20 + index,
                victims=[victim] * 2,
            )
    for index, team in enumerate(("L1", "L2", "L3"), 20):
        _kills(
            data,
            f"{team}-next",
            team,
            event="Event B",
            series=f"{team}-next",
            day=index,
            victims=[OWN_ANGLE] * 4,
        )
    return data


def _thin_angle_data() -> dict[str, list[dict[str, Any]]]:
    data = _tables()
    for day, (team, count) in enumerate((("L1", 4), ("L2", 3), ("L3", 3)), 4):
        _kills(
            data,
            f"{team}-history",
            team,
            event="Event A",
            series=f"{team}-history",
            day=day,
            victims=[LEAGUE_ANGLE] * count,
        )
    for index in range(2):
        _kills(
            data,
            f"thin-kills-history-{index}",
            "ThinKills",
            event="Event A",
            series=f"thin-kills-history-{index}",
            day=index + 1,
            victims=[OWN_ANGLE],
        )
    _kills(
        data,
        "thin-kills-next",
        "ThinKills",
        event="Event B",
        series="thin-kills-next",
        day=20,
        victims=[OWN_ANGLE],
    )
    _kills(
        data,
        "thin-series-history",
        "ThinSeries",
        event="Event A",
        series="thin-series-history",
        day=3,
        victims=[OWN_ANGLE] * 3,
    )
    _kills(
        data,
        "thin-series-next",
        "ThinSeries",
        event="Event B",
        series="thin-series-next",
        day=21,
        victims=[OWN_ANGLE],
    )
    return data


def _run(
    path: Path, data: dict[str, list[dict[str, Any]]]
) -> tuple[list[angles.Trial], FeatureNote]:
    engine = build_db.write(path, data)
    try:
        with engine.connect() as conn:
            units = rows.units(conn)
            trials = list(angles.trials(conn, units))
            (note,) = angle_evaluation.holdout(conn, units)
        return trials, note
    finally:
        engine.dispose()


def test_repeated_angle_uses_earlier_other_teams_and_resamples_by_series(tmp_path: Path) -> None:
    trials, note = _run(tmp_path / "repeat.duckdb", _angle_data(repeat=True))
    forecast = [trial for trial in trials if trial.team == "T"]

    assert [(trial.series, trial.hit, trial.league_hit, trial.n) for trial in forecast] == [
        ("t-next-0", 2, 0, 4),
        ("t-next-1", 2, 0, 2),
        ("t-next-2", 2, 0, 2),
    ]
    assert note.hit is not None
    assert (note.hit.count, note.hit.total) == (6, 8)
    assert note.league is not None
    assert (note.league.count, note.league.total) == (0, 8)
    expected = resampled(
        {"t-next-0": (2, 4), "t-next-1": (2, 2), "t-next-2": (2, 2)},
        lambda pairs: sum(gain for gain, _ in pairs) / sum(n for _, n in pairs),
    )
    assert (note.value, note.low, note.high, note.p) == (
        expected.value,
        expected.low,
        expected.high,
        expected.p,
    )
    assert note.low is not None
    assert note.low > 0
    assert note.evidence is Evidence.repeats


# the angles are the served 10 by 10 cells: kills into two fine cells of one are one angle
def test_an_angle_is_counted_on_the_served_grid(tmp_path: Path) -> None:
    data = _angle_data(repeat=True)
    for kill in data["kills"]:
        if kill["killer_team"] == "T" and kill["game_id"].startswith("t-history"):
            kill["vx"] += 800 * (kill["round"] % 2)
    trials, _ = _run(tmp_path / "grid.duckdb", data)
    assert [t.hit for t in trials if t.team == "T"] == [2, 2, 2]


def test_changed_angle_is_history(tmp_path: Path) -> None:
    trials, note = _run(tmp_path / "changed.duckdb", _angle_data(repeat=False))
    forecast = [trial for trial in trials if trial.team == "T"]

    assert [(trial.hit, trial.league_hit, trial.n) for trial in forecast] == [(0, 0, 2)] * 3
    assert note.value == 0
    assert note.low == 0
    assert note.evidence is Evidence.history


def test_thin_angles_produce_no_trials_or_interval(tmp_path: Path) -> None:
    trials, note = _run(tmp_path / "thin.duckdb", _thin_angle_data())

    assert trials == []
    assert note.value is None
    assert note.hit is None
    assert note.evidence is Evidence.untested
