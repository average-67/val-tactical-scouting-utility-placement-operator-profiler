# A made-up league for the review ledger (generated here, not GRID data), on Lotus attack.
#
# Team T plays 7 series against O, one map each. In maps 1 to 6 it casts a trapwire at
# (3000, 3000) in rounds 1 to 4 of 12; in map 7 it casts there twice (held); in map 8 it does not.
# Team X plays 25 earlier maps against O and casts the same trapwire in 5 of them, the league
# the lines are judged against.

from datetime import UTC, datetime, timedelta
from typing import Any

MAP = "lotus"
EVENT = "Cup 2025"
EVENTS = {1: "Cup A", 2: "Cup A", 3: "Cup A", 4: "Cup A", 5: "Cup B", 6: "Cup B"}
ROUNDS = 12
T, OTHER, X = "T", "O", "X"
SPOT = (3000.0, 3000.0)
ELSEWHERE = (9000.0, 9000.0)
T_MAPS = 8
X_MAPS = 25
HELD_IN = {1, 2, 3, 4, 5, 6, 7}


def _at(day: int) -> datetime:
    return datetime(2025, 1, 1, tzinfo=UTC) + timedelta(days=day)


def _cast(game: str, team: str, rnd: int, xy: tuple[float, float]) -> dict[str, Any]:
    return {
        "game_id": game,
        "round": rnd,
        "t": 5.0,
        "player_id": f"{team}1",
        "team_id": team,
        "side": "attacker",
        "ability": "trapwire",
        "x": xy[0],
        "y": xy[1],
        "precise": True,
        "slot": None,
        "agent": "killjoy",
    }


def _game(
    game: str, series: str, day: int, teams: tuple[str, str], event: str = EVENT
) -> dict[str, list[dict]]:
    at = _at(day)
    out: dict[str, list[dict]] = {"games": [], "game_team": [], "team_round": [], "series_team": []}
    out["games"].append(
        {"game_id": game, "series_id": series, "map": MAP, "patch": "1"}
        | {"started_at": at, "event": event}
    )
    for team, other in (teams, teams[::-1]):
        out["game_team"].append(
            {"game_id": game, "series_id": series, "map": MAP, "started_at": at, "event": event}
            | {"team_id": team, "team_name": team, "won": team == teams[0], "opp_id": other}
        )
        out["series_team"].append(
            {"series_id": series, "team_id": team, "started_at": at, "event": event}
            | {"won": team == teams[0], "opp_id": other}
        )
        for r in range(1, ROUNDS + 1):
            out["team_round"].append(
                {"game_id": game, "round": r, "team_id": team, "map": MAP, "won": r < 7}
                | {"side": "attacker" if team == teams[0] else "defender", "opp_id": other}
            )
    return out


def tables() -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {
        k: [] for k in ("games", "game_team", "team_round", "series_team", "casts")
    }

    def add(found: dict[str, list[dict]]) -> None:
        for k, v in found.items():
            out[k] += v

    for i in range(X_MAPS):
        add(_game(f"x{i}", f"sx{i}", i, (X, OTHER)))
        spot = SPOT if i < 5 else ELSEWHERE
        out["casts"] += [_cast(f"x{i}", X, r, spot) for r in (1, 2)]
    for i in range(1, T_MAPS + 1):
        add(_game(f"t{i}", f"st{i}", 30 + i, (T, OTHER), EVENTS.get(i, "Cup C")))
        if i in HELD_IN:
            out["casts"] += [
                _cast(f"t{i}", T, r, SPOT) for r in ((1, 2, 3, 4) if i < 7 else (1, 2))
            ]
        else:
            out["casts"].append(_cast(f"t{i}", T, 1, ELSEWHERE))
    return out
