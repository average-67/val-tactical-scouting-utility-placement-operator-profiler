# A made-up league for the aim test (generated here, not GRID data), on Lotus attack.
#
# Team T throws a recon bolt from one 5 m cell in five series. Its first three series (Cup A)
# aim along x; in Cup B it keeps that aim in 3 casts, in Cup C it turns to y in 3 casts. Teams
# X1 to X3 threw from the same cell in earlier series, half of their casts aimed along x.

from typing import Any

from support import ledger_league

T = "T"
TEAMS = ("X1", "X2", "X3")
ALONG_X = (1.0, 0.0, 0.0)
ALONG_Y = (0.0, 1.0, 0.0)
SPOT = (3000.0, 3000.0)
ABILITY = "recon-bolt"


def cast(game: str, team: str, rnd: int, view: tuple[float, float, float]) -> dict[str, Any]:
    return ledger_league.cast(game, team, rnd, SPOT) | {
        "ability": ABILITY,
        "vx": view[0],
        "vy": view[1],
        "vz": view[2],
    }


def tables() -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {
        k: [] for k in ("games", "game_team", "team_round", "series_team", "casts")
    }

    def add(found: dict[str, list[dict]]) -> None:
        for k, v in found.items():
            out[k] += v

    for i, team in enumerate(TEAMS):
        for j in range(2):
            game = f"{team}-{j}"
            add(ledger_league.game(game, f"s{game}", i * 2 + j, (team, ledger_league.OTHER)))
            out["casts"] += [cast(game, team, r, ALONG_X if r % 2 else ALONG_Y) for r in (1, 2)]
    plan = [
        ("Cup A", ALONG_X, (1, 2)),
        ("Cup A", ALONG_X, (1, 2)),
        ("Cup A", ALONG_X, (1, 2)),
        ("Cup B", ALONG_X, (1, 2, 3)),
        ("Cup C", ALONG_Y, (1, 2, 3)),
    ]
    for i, (event, view, rounds) in enumerate(plan):
        game = f"t{i}"
        add(ledger_league.game(game, f"st{i}", 30 + i, (T, ledger_league.OTHER), event))
        out["casts"] += [cast(game, T, r, view) for r in rounds]
    return out
