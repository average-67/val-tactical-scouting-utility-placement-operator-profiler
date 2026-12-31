import gc
import logging
import time
from dataclasses import dataclass, field
from threading import Thread
from typing import TYPE_CHECKING, Self

from val_scout.dao.loads import latest_version, read_evaluation
from val_scout.dao.store import Store
from val_scout.schemas.checks.accuracy import AccuracyOut
from val_scout.services.live import accuracy
from val_scout.services.live.answers import Answers
from val_scout.services.live.catalog import Catalog
from val_scout.services.matches.replay import Replays
from val_scout.services.matchup import counters, rating
from val_scout.services.veto import form

if TYPE_CHECKING:
    from val_scout.core.agents.counters import Claims
    from val_scout.dao.loads import Version
    from val_scout.dao.store import Engine
    from val_scout.services.live.logos import Logos

log = logging.getLogger("val_scout")

CHECK_EVERY_S = 300


def saved_tests(engine: Engine) -> tuple[Replays, AccuracyOut]:
    try:
        if evaluation := read_evaluation(engine):
            return Replays(evaluation.replay, evaluation.agents), accuracy.build(evaluation)
        log.warning("no evaluation is saved, the accuracy page is empty: run `val-scout evaluate`")
    except ValueError:
        log.warning("the saved evaluation is from other code, run `val-scout evaluate` again")
    return Replays(), AccuracyOut(rows=[], habits=[], agents_by_last=[])


@dataclass(frozen=True, slots=True)
class Dataset:
    version: Version
    catalog: Catalog
    answers: Answers
    replays: Replays
    accuracy: AccuracyOut
    claims: Claims
    bodies: dict[str, tuple[bytes, str]] = field(default_factory=dict)

    @classmethod
    def load(cls, engine: Engine, logos: Logos) -> Self:
        version = latest_version(engine)
        store = Store(engine)
        replays, found = saved_tests(engine)
        return cls(
            version=version,
            catalog=Catalog(store, logos),
            answers=Answers(store, replays.keys),
            replays=replays,
            accuracy=found,
            claims=counters.claims_of(found),
        ).warmed(store)

    def warmed(self, store: Store) -> Self:
        form.book(store)
        rating.ratings(store)
        for team in self.catalog.teams[:1]:
            self.answers.warm(team.slug)
        return self


class LiveData:
    def __init__(self, engine: Engine, logos: Logos) -> None:
        self._engine, self._logos = engine, logos
        self.current = self._load()

    def _load(self) -> Dataset:
        started = time.perf_counter()
        found = Dataset.load(self._engine, self._logos)
        log.info("data of load %s ready in %.1f s", found.version, time.perf_counter() - started)
        return found

    def refresh(self) -> bool:
        if latest_version(self._engine) == self.current.version:
            return False
        gc.unfreeze()
        self.current = self._load()
        gc.collect()
        gc.freeze()
        return True

    def watch(self) -> None:
        gc.freeze()
        Thread(target=self._watch, name="new-data", daemon=True).start()

    def _watch(self) -> None:
        while True:
            time.sleep(CHECK_EVERY_S)
            try:
                self.refresh()
            except Exception:
                log.exception("new data could not be read: the last data stays")
