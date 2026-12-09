# A small made-up league for spot tests (generated here, not GRID data), on Ascent defense.
#
# Team T plays Killjoy (t1) and Viper (t2) in 5 games of 10 rounds. Its nanoswarm spot at
# (1000, 1000): rounds 1-7 there, round 8 3 m to one side and round 9 3.4 m to the other (both
# count), round 10 3.6 m away (does not). Viper's toxic screen is cast from the same place in
# rounds 1-4. Its turret at (5000, 5000) comes at 60 s: a habit, but not a setup.
# O1 plays Killjoy in 2 games: nanoswarm at the spot in rounds 1-3 and 3.49 m away in round 6
# (4 counted rounds a game), 3.6 m away in rounds 4-5. O2 plays Sage in 2 games: not a Killjoy
# round, so not in the league base.

from datetime import UTC, datetime
from typing import Any

MAP = "ascent"
T_GAMES = [f"tg{i}" for i in range(5)]
O_GAMES = ["og0", "og1"]
ROUNDS = range(1, 11)


T1, T2 = ("t1", "T", "killjoy"), ("t2", "T", "viper")
O1, O2 = ("o1", "O1", "killjoy"), ("o2", "O2", "sage")


def _cast(at: tuple[str, int, float], who: tuple[str, str, str], ability: str, xy: tuple) -> dict:
    (game, rnd, t), (pid, team, agent) = at, who
    return {
        "game_id": game,
        "round": rnd,
        "t": t,
        "player_id": pid,
        "team_id": team,
        "side": "defender",
        "ability": ability,
        "x": float(xy[0]),
        "y": float(xy[1]),
        "precise": True,
        "slot": None,
        "agent": agent,
    }


def _team_casts() -> list[dict]:
    rows = []
    edges = {8: (700, 1000), 9: (1340, 1000), 10: (1000, 1360)}
    for g in T_GAMES:
        for r in ROUNDS:
            rows.append(_cast((g, r, 3.0), T1, "nanoswarm", edges.get(r, (1000, 1000))))
            rows.append(_cast((g, r, 60.0), T1, "turret", (5000, 5000)))
        rows += [_cast((g, r, 2.0), T2, "toxic-screen", (1000, 1000)) for r in range(1, 5)]
    return rows


def _league_casts() -> list[dict]:
    rows = []
    at = {1: (1000, 1000), 2: (1000, 1000), 3: (1000, 1000), 6: (1000, 1349)}
    at |= {4: (1000, 1360), 5: (1000, 1360)}
    for g in O_GAMES:
        rows += [_cast((g, r, 3.0), O1, "nanoswarm", xy) for r, xy in at.items()]
        rows.append(_cast((g, 1, 3.0), O2, "barrier-orb", (1000, 1000)))
    return rows


def tables() -> dict[str, list[dict[str, Any]]]:
    teams = [("T", "Tango", T_GAMES, {"t1": "killjoy", "t2": "viper"})]
    teams += [("O1", "Oscar", O_GAMES, {"o1": "killjoy"}), ("O2", "Omega", O_GAMES, {"o2": "sage"})]
    loadouts, team_round, game_team, rosters = [], [], [], []
    for team, name, games, players in teams:
        for i, g in enumerate(games):
            start = datetime(2025, 1 + i, 1, tzinfo=UTC)
            game_team.append(
                {
                    "game_id": g,
                    "team_id": team,
                    "team_name": name,
                    "started_at": start,
                    "won": i % 2 == 0,
                }
            )
            rosters += [{"game_id": g, "player_id": p, "player_name": p.upper()} for p in players]
            for r in ROUNDS:
                team_round.append(
                    {
                        "game_id": g,
                        "round": r,
                        "team_id": team,
                        "side": "defender",
                        "won": r % 2 == 0,
                        "map": MAP,
                        "patch": "1",
                        "buy": "full",
                        "operators": 0,
                    }
                )
                loadouts += [
                    {
                        "game_id": g,
                        "round": r,
                        "player_id": pid,
                        "team_id": team,
                        "side": "defender",
                        "agent": agent,
                    }
                    for pid, agent in players.items()
                ]
    first = {r["game_id"]: r["started_at"] for r in reversed(game_team)}  # the first team's start
    games = [
        {"game_id": g, "map": MAP, "patch": "1", "started_at": first[g]} for g in T_GAMES + O_GAMES
    ]
    casts = _team_casts() + _league_casts()
    return {
        "games": games,
        "game_team": game_team,
        "team_round": team_round,
        "loadouts": loadouts,
        "rosters": rosters,
        "casts": casts,
        "abilities": [{k: v for k, v in c.items() if k != "agent"} for c in casts],
    }
