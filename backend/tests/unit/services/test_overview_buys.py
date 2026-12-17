from typing import TYPE_CHECKING

from val_scout.schemas.enums import BuyKind
from val_scout.services.overview import buy_chain, buy_view

if TYPE_CHECKING:
    from val_scout.schemas.overview import BuyChain


def _chain(*, team: bool) -> BuyChain:
    chains = {
        (True, True, True): 3,
        (True, True, False): 2,
        (True, True, None): 1,
        (True, False, True): 4,
        (False, True, True): 5,
        (False, False, False): 1,
        (False, None, None): 2,
    }
    return buy_chain(chains, team=team)


def test_the_team_chain_counts_wins_then_conversions_then_bonus_rounds() -> None:
    chain = _chain(team=True)
    assert (chain.pistol.x, chain.pistol.n) == (10, 18)
    assert (chain.conversion.x, chain.conversion.n) == (6, 10)
    assert (chain.bonus.x, chain.bonus.n) == (3, 5)


def test_the_opponent_chain_is_the_same_rounds_from_the_other_side() -> None:
    chain = _chain(team=False)
    assert (chain.pistol.x, chain.pistol.n) == (8, 18)
    assert (chain.conversion.x, chain.conversion.n) == (1, 6)
    assert (chain.bonus.x, chain.bonus.n) == (1, 1)


def test_no_pistols_gives_empty_rates() -> None:
    chain = buy_chain({}, team=True)
    assert [chain.pistol.n, chain.conversion.n, chain.bonus.n] == [0, 0, 0]


def test_the_opponent_matchup_flips_the_pairing_and_the_result() -> None:
    matchups = {("eco", "full"): (2, 10), ("full", "eco"): (9, 10)}
    team = {(m.buy, m.versus): m.won for m in buy_view(matchups, {}, team=True).matchups}
    opp = {(m.buy, m.versus): m.won for m in buy_view(matchups, {}, team=False).matchups}
    assert len(team) == len(opp) == 9
    assert (team[BuyKind.eco, BuyKind.full].x, team[BuyKind.eco, BuyKind.full].n) == (2, 10)
    assert (opp[BuyKind.full, BuyKind.eco].x, opp[BuyKind.full, BuyKind.eco].n) == (8, 10)
    assert opp[BuyKind.half, BuyKind.half].n == 0
