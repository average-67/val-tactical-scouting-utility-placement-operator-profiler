from collections import Counter

from val_scout.dao.reads.events import NAN, Hit, Kill, Loadout
from val_scout.services.fights.fight_rounds import Played, Round, _guns, avenges, opens

ACE, BEE, XAN, YUL, CID, DOT = range(1, 7)
TEAM = {ACE: "A", BEE: "A", CID: "A", XAN: "B", YUL: "B", DOT: "B"}
SIDE = {"A": "attacker", "B": "defender"}


def held(player: int, weapon: str | None, sidearm: str = "classic", buy: str = "full") -> Played:
    team = TEAM[player]
    row = Loadout(1, SIDE[team], team == "A", player, "jett", weapon, sidearm, used_ultimate=False)
    return Played(team, buy, row)


def kill(at: float, killer: int, victim: int, weapon: str | None = "vandal") -> Kill:
    team = TEAM[killer]
    where = (NAN, NAN, NAN, NAN)
    return Kill(1, at, killer, team, SIDE[team], victim, TEAM[victim], weapon, *where)


def test_a_round_counts_kills_trades_clutches_assists_and_kast() -> None:
    players = [held(p, "vandal") for p in (ACE, BEE, XAN, YUL)]
    kills = [kill(10, XAN, BEE), kill(12, ACE, XAN), kill(30, ACE, YUL, None)]
    dealt = [Hit(1, BEE, YUL, 60, 1, 2), Hit(1, ACE, YUL, 90, 1, 1), Hit(1, XAN, BEE, 150, 1, 3)]
    out = Round(players, kills, dealt).lines()
    ace, bee, xan, yul = (out[p] for p in (ACE, BEE, XAN, YUL))
    assert (xan["first_kills"], bee["first_deaths"]) == (1, 1)
    assert (ace["kills"], ace["deaths"], bee["deaths"]) == (2, 0, 1)
    assert (bee["traded"], bee[f"traded_by:{ACE}"]) == (1, 1)
    assert (bee["assists"], bee["damage"], bee["head"], bee["hits"]) == (1, 60, 1, 2)
    assert (ace["clutches"], ace["clutches_won"]) == (1, 1)
    assert (ace["clutch:2"], ace["clutch_won:2"], ace["multi:2"]) == (1, 1, 1)
    assert (ace["kast"], bee["kast"], xan["kast"], yul["kast"]) == (1, 1, 1, 0)


def test_an_empty_round_gives_everyone_a_round_and_kast() -> None:
    out = Round([held(ACE, None)], [], []).lines()
    assert out == {ACE: Counter(rounds=1, kast=1)}


def test_a_trade_kill_is_on_a_player_who_killed_a_team_mate_in_the_last_5_s() -> None:
    kills = [
        kill(10.0, XAN, BEE),
        kill(12.0, ACE, XAN),
        kill(16.9, YUL, ACE),
        kill(22.0, CID, YUL),
        kill(30.0, DOT, CID),
        kill(30.0, CID, DOT, None),
    ]
    assert [avenges(k, kills) for k in kills] == [False, True, True, False, False, False]


def test_guns_count_one_rifle_a_sniper_and_the_pistol_of_a_pistol_round() -> None:
    assert _guns(held(ACE, "vandal")) == [("rifle", "vandal")]
    assert _guns(held(ACE, "operator")) == [("sniper", "operator")]
    assert _guns(held(ACE, None, "ghost", "pistol")) == [("pistol", "ghost")]
    assert _guns(held(ACE, None, "ghost", "eco")) == []


def test_a_round_opens_with_the_first_enemy_kill_after_the_buy_phase() -> None:
    assert opens(kill(0.0, ACE, XAN))
    assert not opens(kill(-1.0, ACE, XAN))
    assert not opens(kill(5.0, ACE, BEE))
