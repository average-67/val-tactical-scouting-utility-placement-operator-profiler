# A made-up league written straight into a build database (not GRID data), for the team features.
#
# Tango (ID 100) and Oscar (ID 200) play three Lotus maps in Cup 2025 (s1: g1 and g2, s2: g3) and
# one Ascent map (s3: g4), a unit of one map that every answer leaves out. Each kept map has four
# rounds per team: Tango attacks rounds 1-2 (a won pistol, a lost full buy with an Operator and a
# plant by 4 alive attackers, 1 far) and defends rounds 3-4 (a won half buy, a lost full buy with
# an Operator). Kills: round 1, Oscar's Dot kills Ace at 10 s and Bee kills Dot at 12 s (traded);
# round 2, Dot kills Bee at 30 s (not traded); round 3, Ace kills Dot at 5 s.
# Oscar loses the pistol of every map and buys 6,000 in round 2 on g1 and g2, 2,000 on g3.
# Players: Ace (Jett in all three), Bee (Omen in g1 and g2, Sova in g3), Cid (g3 only: one map).
# Tango's Operator: Bee holds it in round 2, Ace in round 4 (two holders on every map); round 2's
# first kill (Dot kills Bee) is a first duel its holder lost.
# Vetoes: s1 Tango bans Bind, Oscar Haven, Tango picks Lotus, Oscar Ascent, Split decides; s2
# Tango bans Bind, Oscar Lotus, Tango picks Ascent, Breeze decides; s3 (Ascent only) Tango bans
# Bind.

from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import insert

from val_scout.dao.build_schema import metadata
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine

TANGO, OSCAR = "100", "200"
NAMES = {TANGO: "Tango", OSCAR: "Oscar"}
EVENT = "Cup 2025"
# game -> (series, map, day, Tango won)
GAMES = {
    "g1": ("s1", "lotus", 1, True),
    "g2": ("s1", "lotus", 2, False),
    "g3": ("s2", "lotus", 10, True),
    "g4": ("s3", "ascent", 20, True),
}
SERIES_WON = {"s1": True, "s2": True, "s3": True}  # by Tango
ACE, BEE, CID, DOT = ("p1", "Ace"), ("p2", "Bee"), ("p3", "Cid"), ("p4", "Dot")
# round -> (Tango's side, buy, Tango won, Tango's Operators); Oscar has the other side and result
HOLDER = {2: BEE, 4: ACE}  # round -> Tango's Operator holder
ROUNDS = {
    1: ("attacker", "pistol", True, 0),
    2: ("attacker", "full", False, 1),
    3: ("defender", "half", True, 0),
    4: ("defender", "full", False, 1),
}
# loadout of both teams in round 2 (the round after Oscar's lost pistol): a light buy from 4,000
LOADOUT_ROUND_2 = {"g1": 6_000, "g2": 6_000, "g3": 2_000, "g4": 6_000}
OTHER = {"attacker": "defender", "defender": "attacker"}
COMPS = {
    TANGO: ("astra jett omen sova viper", "astra jett omen sova viper", "jett kayo sova viper yoru")
}
VETOES = {
    "s1": [
        (TANGO, "ban", "bind"),
        (OSCAR, "ban", "haven"),
        (TANGO, "pick", "lotus"),
        (OSCAR, "pick", "ascent"),
        (None, "decider", "split"),
    ],
    "s2": [
        (TANGO, "ban", "bind"),
        (OSCAR, "ban", "lotus"),
        (TANGO, "pick", "ascent"),
        (None, "decider", "breeze"),
    ],
    "s3": [(TANGO, "ban", "bind")],
}


def _day(day: int) -> datetime:
    return datetime(2025, 1, 1, tzinfo=UTC).replace(day=day)


def _players(game: str) -> list[tuple[tuple[str, str], str, str]]:
    bee = "sova" if game == "g3" else "omen"
    out = [(ACE, TANGO, "jett"), (DOT, OSCAR, "kayo")]
    if game != "g4":
        out.append((BEE, TANGO, bee))
    if game == "g3":
        out.append((CID, TANGO, "yoru"))
    return out


def _kills(game: str) -> list[dict[str, Any]]:
    k = [
        (1, 10.0, DOT, OSCAR, ACE, TANGO),
        (1, 12.0, BEE, TANGO, DOT, OSCAR),
        (2, 30.0, DOT, OSCAR, BEE, TANGO),
        (3, 5.0, ACE, TANGO, DOT, OSCAR),
    ]
    return [
        {"game_id": game, "round": r, "t": t, "killer_id": a[0], "killer_team": at}
        | {"victim_id": v[0], "victim_team": vt}
        for r, t, a, at, v, vt in k
    ]


def tables() -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {name: [] for name in metadata.tables}
    for game, (sid, m, day, t_won) in GAMES.items():
        at = _day(day)
        out["games"].append(
            {"game_id": game, "series_id": sid, "map": m, "started_at": at, "event": EVENT}
        )
        for team, won in ((TANGO, t_won), (OSCAR, not t_won)):
            out["game_team"].append(
                {"game_id": game, "series_id": sid, "map": m, "started_at": at, "event": EVENT}
                | {"team_id": team, "team_name": NAMES[team], "won": won}
            )
            out["comps"] += [{"game_id": game, "team_id": team, "comp": _comp(team, game)}]
        for r, (side, buy, won, ops) in ROUNDS.items():
            for team, s, w, o in ((TANGO, side, won, ops), (OSCAR, OTHER[side], not won, 0)):
                out["team_round"].append(
                    {"game_id": game, "round": r, "team_id": team, "side": s, "won": w}
                    | {"map": m, "buy": buy, "operators": o}
                    | ({"loadout": LOADOUT_ROUND_2[game]} if r == 2 else {})
                )
            for player, team, agent in _players(game):
                own = OTHER[side] if team == OSCAR else side
                sniper = "operator" if HOLDER.get(r) == player else None
                out["loadouts"].append(
                    {"game_id": game, "round": r, "player_id": player[0], "team_id": team}
                    | {"agent": agent, "side": own, "sniper": sniper}
                )
        out["rosters"] += [
            {"game_id": game, "player_id": pid, "player_name": name}
            for (pid, name), _, _ in _players(game)
        ]
        out["kills"] += _kills(game)
        out["plants"].append(
            {"game_id": game, "round": 2, "t": 30.0, "attackers_alive": 4, "attackers_far": 1}
        )
    for sid, won in SERIES_WON.items():
        at = _day(min(d for s, _, d, _ in GAMES.values() if s == sid))
        for team, w in ((TANGO, won), (OSCAR, not won)):
            out["series_team"].append(
                {"series_id": sid, "team_id": team, "won": w, "started_at": at, "event": EVENT}
            )
        out["vetoes"] += [
            {"series_id": sid, "seq": i, "team_id": t, "action": a, "map": m}
            for i, (t, a, m) in enumerate(VETOES[sid], 1)
        ]
    return out


def _comp(team: str, game: str) -> str:
    if team == OSCAR:
        return "breach cypher kayo raze sage"
    return COMPS[TANGO][min(int(game[1:]), 3) - 1]


# every table of build_schema, the given rows in it, the rest of each row null
def write(path: Path, rows: dict[str, list[dict[str, Any]]] | None = None) -> Engine:
    engine = connect(path, read_only=False)
    metadata.create_all(engine)
    with engine.begin() as db:
        for name, found in (rows if rows is not None else tables()).items():
            table = metadata.tables[name]
            full = [dict.fromkeys(table.c.keys()) | {"source": "grid"} | r for r in found]
            if full:
                db.execute(insert(table), full)
    return engine
