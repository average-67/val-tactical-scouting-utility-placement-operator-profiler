from grid_loader.read.feed.buy_phase import Placed, Purse, undone_buys


def _trap(event: str, gear: int, charges: int = 0) -> Placed:
    return Placed(event, "trapwire", 200, charges, Purse(100, gear))


def _free(event: str, charges: int) -> Placed:
    return Placed(event, "turret", 0, charges, Purse(100, 2800))


def test_what_stays_on_the_map_keeps_its_price_gone() -> None:
    assert undone_buys([_trap("a", 2800, 1), _trap("b", 2600)], Purse(100, 2600)) == set()
    assert undone_buys([], Purse(100, 2600)) == set()


def test_one_sold_back_gives_its_price_back() -> None:
    shock = Placed("s", "shock-bolt", 150, 0, Purse(1200, 400))
    drone = Placed("d", "owl-drone", 400, 0, Purse(1200, 0))
    assert undone_buys([shock, drone], Purse(1750, 0)) == {"s", "d"}
    assert undone_buys([shock, drone], Purse(550, 800)) == {"s"}


def test_a_trap_placed_again_counts_once() -> None:
    assert undone_buys([_trap("a", 2800, 1), _trap("b", 2800, 1)], Purse(100, 2800)) == {"a"}


def test_a_free_one_placed_again_has_its_charge_again() -> None:
    assert undone_buys([_free("a", 0), _free("b", 0), _free("c", 0)], Purse(100, 2800)) == {
        "a",
        "b",
    }
    assert undone_buys([_free("a", 1), _free("b", 0)], Purse(100, 2800)) == set()


def test_a_gun_from_a_teammate_is_no_refund_and_hides_none() -> None:
    assert undone_buys([_trap("a", 2800)], Purse(100, 5700)) == set()
    assert undone_buys([_trap("a", 2800)], Purse(300, 5700)) == {"a"}
