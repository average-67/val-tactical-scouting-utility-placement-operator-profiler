from typing import TYPE_CHECKING

from sqlalchemy import select

from val_scout.dao.app_schema import ANSWER_KEY, answers, manifest, suppressed

if TYPE_CHECKING:
    from sqlalchemy import Engine

KEY = ANSWER_KEY[1:]  # what a feature's answer is looked up by


# the stored answers of the app database; None when the export wrote none for the key
class AnswerDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    # a key part left out or None is "", as the export stores it
    def get(self, feature: str, **key: str | None) -> object:
        if extra := set(key) - set(KEY):
            msg = f"not an answer key: {sorted(extra)}"
            raise TypeError(msg)
        where = [answers.c.feature == feature]
        where += [answers.c[k] == (key.get(k) or "") for k in KEY]
        with self.engine.connect() as db:
            return db.execute(select(answers.c.payload).where(*where)).scalar_one_or_none()

    # True when the export left this key out because of the privacy floor
    def below_floor(self, feature: str, **key: str | None) -> bool:
        where = [suppressed.c.feature == feature]
        where += [suppressed.c[k] == (key.get(k) or "") for k in KEY]
        with self.engine.connect() as db:
            return db.execute(select(suppressed.c.feature).where(*where)).first() is not None

    # every stored answer of one feature as (team, window, opponent, payload), in key order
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
