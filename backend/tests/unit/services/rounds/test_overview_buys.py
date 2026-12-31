from collections import Counter
from typing import TYPE_CHECKING

from val_scout.services.rounds.overview import buy_chain

if TYPE_CHECKING:
    from val_scout.schemas.rounds.overview import BuyChain
    from val_scout.services.rounds.overview import Chain


def _chain() -> BuyChain:
    chains: Counter[Chain] = Counter(
        {
            (True, True, True): 3,
            (True, True, False): 2,
            (True, True, None): 1,
            (True, False, True): 4,
            (False, True, True): 5,
            (False, False, False): 1,
            (False, None, None): 2,
        }
    )
    return buy_chain(chains)


def test_the_chain_counts_wins_then_conversions_then_bonus_rounds() -> None:
    chain = _chain()
    assert (chain.pistol.count, chain.pistol.total) == (10, 18)
    assert (chain.conversion.count, chain.conversion.total) == (6, 10)
    assert (chain.bonus.count, chain.bonus.total) == (3, 5)


def test_no_pistols_gives_empty_rates() -> None:
    chain = buy_chain(Counter())
    assert [chain.pistol.total, chain.conversion.total, chain.bonus.total] == [0, 0, 0]
