from itertools import combinations
from typing import NamedTuple

NEWEST = 10


class Purse(NamedTuple):
    credits: int
    gear: int


class Placed(NamedTuple):
    event: str
    ability: str
    price: int
    charges: int
    left: Purse


def undone_buys(placed: list[Placed], at_end: Purse) -> set[str]:
    standing: list[Placed] = []
    back: set[str] = set()
    last: Purse | None = None
    for now in placed:
        before = Purse(now.left.credits, now.left.gear + now.price)
        gone = _paid_back(standing, last, before)
        if not now.price:
            gone += _free_again(standing, now)
        back |= {p.event for p in gone}
        standing = [p for p in standing if p not in gone] + [now]
        last = now.left
    return back | {p.event for p in _paid_back(standing, last, at_end)}


def _paid_back(standing: list[Placed], last: Purse | None, now: Purse) -> list[Placed]:
    if last is None:
        return []
    paid = [p for p in reversed(standing) if p.price][:NEWEST]
    some = [list(c) for n in range(1, len(paid) + 1) for c in combinations(paid, n)]
    for amount in (sum(now) - sum(last), now.credits - last.credits):
        for found in some:
            if sum(p.price for p in found) == amount:
                return found
    return []


def _free_again(standing: list[Placed], now: Placed) -> list[Placed]:
    same = [p for p in standing if p.ability == now.ability and p.charges <= now.charges]
    return same[-1:]
