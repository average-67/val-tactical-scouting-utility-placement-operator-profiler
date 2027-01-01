from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event

from sqlalchemy import create_engine

from val_scout.dao.store import RECENT, Store


def _store() -> Store:
    return Store(create_engine("sqlite://"))


def test_the_same_question_is_answered_once_for_many_visitors() -> None:
    store, worked, start = _store(), [], Barrier(8)

    def ask() -> str:
        start.wait()
        return store.keep_recent(("team",), lambda: worked.append(1) or "answer")

    with ThreadPoolExecutor(8) as pool:
        answers = [f.result() for f in [pool.submit(ask) for _ in range(8)]]
    assert answers == ["answer"] * 8
    assert worked == [1]


def test_a_slow_answer_does_not_hold_up_another() -> None:
    store, begun, done = _store(), Event(), Event()

    def slow() -> str:
        begun.set()
        assert done.wait(5)
        return "slow"

    with ThreadPoolExecutor(1) as pool:
        waiting = pool.submit(store.keep_recent, ("slow",), slow)
        assert begun.wait(5)
        assert store.keep_recent(("quick",), lambda: "quick") == "quick"
        done.set()
        assert waiting.result() == "slow"


def test_nothing_is_not_remembered() -> None:
    store = _store()
    assert store.keep_recent(("junk",), lambda: None) is None
    assert store.keep_recent(("junk",), lambda: "found") == "found"


def test_many_small_answers_do_not_push_out_another_kind() -> None:
    store = _store()
    store.keep_recent(("league",), lambda: "first")
    for game in range(RECENT + 1):
        store.keep_recent(("game", game), lambda: "small")
    assert store.keep_recent(("league",), lambda: "again") == "first"
    assert store.keep_recent(("game", 0), lambda: "again") == "again"
