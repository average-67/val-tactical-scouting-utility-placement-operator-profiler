from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from support import build_db
from val_scout.core.evidence import Evidence
from val_scout.dao.build_schema import metadata
from val_scout.evaluate import hits as hit_evaluation
from val_scout.evaluate.bootstrap import resampled
from val_scout.services import hits, rows

if TYPE_CHECKING:
    from pathlib import Path

    from val_scout.schemas.evaluation import FeatureNote


OWN_CELL = (2000.0, 0.0)
LEAGUE_CELLS = ((4000.0, 0.0), (6000.0, 0.0), (8000.0, 0.0))
CHANGED_CELL = (1000.0, 0.0)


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


def _casts(
    data: dict[str, list[dict[str, Any]]],
    game: str,
    team: str,
    *,
    event: str,
    series: str,
    day: int,
    hit_cells: list[tuple[float, float] | None],
    ability: str = "snake-bite",
) -> None:
    _game(data, game, team, event=event, series=series, day=day)
    for rnd, cell in enumerate(hit_cells, 1):
        data["team_round"].append(
            {"game_id": game, "round": rnd, "team_id": team, "side": "attacker"}
        )
        data["casts"].append(
            {
                "game_id": game,
                "round": rnd,
                "t": 5.0,
                "player_id": f"player-{team}",
                "team_id": team,
                "side": "attacker",
                "ability": ability,
                "x": 1000.0,
                "y": 0.0,
            }
        )
        if cell is not None:
            data["damage_events"].append(
                {
                    "game_id": game,
                    "round": rnd,
                    "t": 6.0,
                    "attacker_id": f"player-{team}",
                    "attacker_team": team,
                    "victim_id": f"victim-{team}",
                    "victim_team": f"opponent-{team}",
                    "damage_source": ability,
                    "amount": 10,
                    "vx": cell[0],
                    "vy": cell[1],
                }
            )


def _hit_data(*, repeat: bool) -> dict[str, list[dict[str, Any]]]:
    data = _tables()
    for index in range(3):
        _casts(
            data,
            f"t-history-{index}",
            "T",
            event="Event A",
            series=f"t-history-{index}",
            day=index + 1,
            hit_cells=[OWN_CELL] * 5,
        )
    for index, (team, count) in enumerate((("L1", 4), ("L2", 3), ("L3", 3)), 4):
        _casts(
            data,
            f"{team}-history",
            team,
            event="Event A",
            series=f"{team}-history",
            day=index,
            hit_cells=[LEAGUE_CELLS[index - 4]] * count,
        )
    for index in range(3):
        series = f"t-next-{index}"
        if repeat and index == 0:
            _casts(
                data,
                f"t-next-{index}-repeat",
                "T",
                event="Event B",
                series=series,
                day=20 + index,
                hit_cells=[OWN_CELL] * 2,
            )
            _casts(
                data,
                f"t-next-{index}-change",
                "T",
                event="Event B",
                series=series,
                day=20 + index,
                hit_cells=[CHANGED_CELL] * 2,
            )
        else:
            cell = OWN_CELL if repeat else CHANGED_CELL
            _casts(
                data,
                f"t-next-{index}",
                "T",
                event="Event B",
                series=series,
                day=20 + index,
                hit_cells=[cell] * 2,
            )
    for index, team in enumerate(("L1", "L2", "L3"), 20):
        _casts(
            data,
            f"{team}-next",
            team,
            event="Event B",
            series=f"{team}-next",
            day=index,
            hit_cells=[OWN_CELL] * 4,
        )
    return data


def _thin_hit_data() -> dict[str, list[dict[str, Any]]]:
    data = _tables()
    for index, (team, count) in enumerate((("L1", 4), ("L2", 3), ("L3", 3)), 1):
        _casts(
            data,
            f"{team}-history",
            team,
            event="Event A",
            series=f"{team}-history",
            day=index,
            hit_cells=[LEAGUE_CELLS[index - 1]] * count,
        )
    for index in range(2):
        _casts(
            data,
            f"thin-rounds-history-{index}",
            "ThinRounds",
            event="Event A",
            series=f"thin-rounds-history-{index}",
            day=index + 4,
            hit_cells=[OWN_CELL],
        )
    _casts(
        data,
        "thin-rounds-next",
        "ThinRounds",
        event="Event B",
        series="thin-rounds-next",
        day=20,
        hit_cells=[OWN_CELL] * 2,
    )
    _casts(
        data,
        "thin-series-history",
        "ThinSeries",
        event="Event A",
        series="thin-series-history",
        day=6,
        hit_cells=[OWN_CELL] * 3,
    )
    _casts(
        data,
        "thin-series-next",
        "ThinSeries",
        event="Event B",
        series="thin-series-next",
        day=21,
        hit_cells=[OWN_CELL] * 2,
    )
    _casts(
        data,
        "low-rounds-0",
        "LR0",
        event="Event A",
        series="lr0",
        day=7,
        hit_cells=[LEAGUE_CELLS[0]] * 3,
        ability="shock-bolt",
    )
    _casts(
        data,
        "low-rounds-1",
        "LR1",
        event="Event A",
        series="lr1",
        day=8,
        hit_cells=[LEAGUE_CELLS[1]] * 3,
        ability="shock-bolt",
    )
    _casts(
        data,
        "low-rounds-2",
        "LR2",
        event="Event A",
        series="lr2",
        day=9,
        hit_cells=[LEAGUE_CELLS[2]] * 3,
        ability="shock-bolt",
    )
    for index in range(2):
        _casts(
            data,
            f"thin-league-rounds-history-{index}",
            "ThinLeagueRounds",
            event="Event A",
            series=f"thin-league-rounds-history-{index}",
            day=index + 10,
            hit_cells=[OWN_CELL] * 2,
            ability="shock-bolt",
        )
    _casts(
        data,
        "thin-league-rounds-next",
        "ThinLeagueRounds",
        event="Event B",
        series="thin-league-rounds-next",
        day=22,
        hit_cells=[OWN_CELL] * 2,
        ability="shock-bolt",
    )
    for index in range(2):
        _casts(
            data,
            f"low-teams-{index}",
            f"FT{index}",
            event="Event A",
            series=f"ft{index}",
            day=index + 12,
            hit_cells=[LEAGUE_CELLS[index]] * 5,
            ability="fault-line",
        )
    for index in range(2):
        _casts(
            data,
            f"thin-league-teams-history-{index}",
            "ThinLeagueTeams",
            event="Event A",
            series=f"thin-league-teams-history-{index}",
            day=index + 14,
            hit_cells=[OWN_CELL] * 2,
            ability="fault-line",
        )
    _casts(
        data,
        "thin-league-teams-next",
        "ThinLeagueTeams",
        event="Event B",
        series="thin-league-teams-next",
        day=23,
        hit_cells=[OWN_CELL] * 2,
        ability="fault-line",
    )
    return data


def _run(path: Path, data: dict[str, list[dict[str, Any]]]) -> tuple[list[hits.Trial], FeatureNote]:
    engine = build_db.write(path, data)
    try:
        with engine.connect() as conn:
            units = rows.units(conn)
            trials = list(hits.trials(conn, units))
            (note,) = hit_evaluation.holdout(conn, units)
        return trials, note
    finally:
        engine.dispose()


def test_repeated_hit_cells_use_earlier_other_teams_and_resample_by_series(tmp_path: Path) -> None:
    trials, note = _run(tmp_path / "repeat.duckdb", _hit_data(repeat=True))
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


def test_changed_hit_cells_are_history(tmp_path: Path) -> None:
    trials, note = _run(tmp_path / "changed.duckdb", _hit_data(repeat=False))
    forecast = [trial for trial in trials if trial.team == "T"]

    assert [(trial.hit, trial.league_hit, trial.n) for trial in forecast] == [(0, 0, 2)] * 3
    assert note.value == 0
    assert note.low == 0
    assert note.evidence is Evidence.history


def test_thin_hit_histories_and_league_populations_produce_no_trials(tmp_path: Path) -> None:
    trials, note = _run(tmp_path / "thin.duckdb", _thin_hit_data())

    assert trials == []
    assert note.value is None
    assert note.hit is None
    assert note.evidence is Evidence.untested
