from typing import TYPE_CHECKING

from sqlalchemy import select

from val_scout.dao.app_schema import ANSWER_KEY, answers, manifest, suppressed

if TYPE_CHECKING:
    from collections.abc import Iterable

    from sqlalchemy import Engine

KEY = ANSWER_KEY[1:]  # what a feature's answer is looked up by


# Stored answers of some features read once, for a caller that looks up thousands of keys: the
# same lookup as `AnswerDao.get`, without a connection per key.
class AnswerSnapshot:
    def __init__(self, found: dict[tuple[str, ...], object]) -> None:
        self.found = found

    def get(self, feature: str, **key: str | None) -> object:
        if extra := set(key) - set(KEY):
            msg = f"not an answer key: {sorted(extra)}"
            raise TypeError(msg)
        return self.found.get((feature, *(key.get(k) or "" for k in KEY)))


class AnswerDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def get(self, feature: str, **key: str | None) -> object:
        if extra := set(key) - set(KEY):
            msg = f"not an answer key: {sorted(extra)}"
            raise TypeError(msg)
        where = [answers.c.feature == feature]
        where += [answers.c[k] == (key.get(k) or "") for k in KEY]
        with self.engine.connect() as db:
            return db.execute(select(answers.c.payload).where(*where)).scalar_one_or_none()

    def snapshot(self, features: Iterable[str]) -> AnswerSnapshot:
        c = answers.c
        query = select(c.feature, *(c[k] for k in KEY), c.payload).where(c.feature.in_(features))
        with self.engine.connect() as db:
            return AnswerSnapshot({(f, *k): p for f, *k, p in db.execute(query)})

    # the answers of some features for one team and window, without an opponent, in one query: a
    # page composed from many answers reads them at once
    def of_team(self, features: Iterable[str], team: str, window: str) -> AnswerSnapshot:
        c = answers.c
        query = select(c.feature, *(c[k] for k in KEY), c.payload).where(
            c.feature.in_(features), c.team == team, c.window == window, c.opponent == ""
        )
        with self.engine.connect() as db:
            return AnswerSnapshot({(f, *k): p for f, *k, p in db.execute(query)})

    # True when the export left this key out because of the privacy floor
    def below_floor(self, feature: str, **key: str | None) -> bool:
        where = [suppressed.c.feature == feature]
        where += [suppressed.c[k] == (key.get(k) or "") for k in KEY]
        with self.engine.connect() as db:
            return db.execute(select(suppressed.c.feature).where(*where)).first() is not None

    def of(self, feature: str) -> list[tuple[str, str, str, object]]:
        c = answers.c
        query = (
            select(c.team, c.window, c.opponent, c.payload)
            .where(c.feature == feature, c.map == "")
            .order_by(c.team, c.window, c.opponent)
        )
        with self.engine.connect() as db:
            return [(t, w, o, p) for t, w, o, p in db.execute(query)]

    def manifest(self, key: str) -> object:
        query = select(manifest.c.value).where(manifest.c.key == key)
        with self.engine.connect() as db:
            return db.execute(query).scalar_one_or_none()
