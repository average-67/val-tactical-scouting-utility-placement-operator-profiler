from val_scout.services.fight_rounds import Kill, Played, Round, _guns, _held, avenges, opens

# two players a side: Ace and Bee for A, Xan and Yul for B; A wins the round
PLAYERS = [
    Played(
        team="A", player="ace", side="attacker", agent="jett", items="vandal", won=True, buy="full"
    ),
    Played(
        team="A", player="bee", side="attacker", agent="sova", items="phantom", won=True, buy="full"
    ),
    Played(
        team="B", player="xan", side="defender", agent="omen", items="vandal", won=False, buy="full"
    ),
    Played(
        team="B",
        player="yul",
        side="defender",
        agent="cypher",
        items="vandal",
        won=False,
        buy="full",
    ),
]


def test_a_round_counts_kills_trades_clutches_assists_and_kast() -> None:
    kills = [
        Kill(10.0, "xan", "B", "bee", "A", "vandal"),  # first kill: Xan on Bee
        Kill(
            12.0, "ace", "A", "xan", "B", "vandal"
        ),  # Ace trades Bee 2 s later, and is A's last alive
        Kill(30.0, "ace", "A", "yul", "B", None),  # Ace wins the 1v1
    ]
    damage = {("bee", "yul"): (60, 1, 2), ("ace", "yul"): (90, 1, 1), ("xan", "bee"): (150, 1, 3)}
    out = Round(PLAYERS, kills, damage).lines()
    ace, bee, xan, yul = out["ace"], out["bee"], out["xan"], out["yul"]
    assert (xan["first_kills"], bee["first_deaths"]) == (1, 1)
    assert (ace["kills"], ace["deaths"], bee["deaths"]) == (2, 0, 1)
    assert (bee["traded"], bee["traded_by:ace"]) == (1, 1)
    assert (ace["weapon:vandal"], ace["weapon:ability"]) == (1, 1)
    assert (bee["assists"], bee["damage"], bee["head"], bee["hits"]) == (1, 60, 1, 2)
    assert (ace["clutches"], ace["clutches_won"]) == (1, 1)
    assert (ace["clutch:2"], ace["clutch_won:2"], ace["multi:2"]) == (1, 1, 1)
    assert (ace["kast"], bee["kast"], xan["kast"], yul["kast"]) == (1, 1, 1, 0)


def test_a_trade_kill_is_on_a_man_who_killed_a_teammate_in_the_last_5_s() -> None:
    kills = [
        Kill(10.0, "xan", "B", "bee", "A", "vandal"),
        Kill(12.0, "ace", "A", "xan", "B", "vandal"),
        Kill(16.9, "yul", "B", "ace", "A", "vandal"),
        Kill(22.0, "cid", "A", "yul", "B", "vandal"),
        Kill(30.0, "dot", "B", "cid", "A", "vandal"),
        Kill(30.0, "cid", "A", "dot", "B", None),
    ]
    assert [avenges(k, kills) for k in kills] == [False, True, True, False, False, False]


def test_guns_count_one_rifle_the_best_pistol_and_a_sniper() -> None:
    assert _guns("melee,vandal,heavyshield", "full") == [("rifle", "vandal")]
    assert _guns("melee,classic,ghost", "pistol") == [("pistol", "ghost")]
    assert _guns("melee,operator,classic", "full") == [("sniper", "operator")]


def test_the_buy_decides_which_gun_a_round_counts() -> None:
    assert _held("melee,sheriff,vandal", "full") == "vandal"
    assert _held("melee,sheriff", "full") is None
    assert _held("melee,sheriff,spectre", "half") == "spectre"
    assert _held("melee,classic,sheriff", "half") == "sheriff"
    assert _held("melee,classic,ghost", "pistol") == "ghost"
    assert _held("melee,sheriff", "eco") is None
    assert _held(None, "half") is None


def test_a_round_opens_with_the_first_enemy_kill_after_the_buy_phase() -> None:
    assert opens(0.0, "A", "B")
    assert not opens(-1.0, "A", "B")
    assert not opens(5.0, "A", "A")
    assert not opens(None, "A", "B")
