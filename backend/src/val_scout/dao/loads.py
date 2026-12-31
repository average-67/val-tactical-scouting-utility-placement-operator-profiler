from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import select

from val_scout.dao import tables as t
from val_scout.schemas.checks.evaluation import Evaluation

if TYPE_CHECKING:
    from sqlalchemy import Engine


class Version(NamedTuple):
    load: int | None
    evaluation: int | None


def latest_version(engine: Engine) -> Version:
    with engine.connect() as db:
        return Version(*db.execute(select(t.versions)).one())


def read_evaluation(engine: Engine) -> Evaluation | None:
    c = t.evaluations.c
    with engine.connect() as db:
        found = db.execute(select(c.result).order_by(c.id.desc()).limit(1)).scalar_one_or_none()
    return None if found is None else Evaluation.model_validate(found)


def save_evaluation(engine: Engine, evaluation: Evaluation) -> None:
    result = evaluation.model_dump(mode="json")
    with engine.begin() as db:
        db.execute(t.evaluations.insert().values(result=result))
