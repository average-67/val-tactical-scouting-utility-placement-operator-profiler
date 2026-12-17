import json
from typing import TYPE_CHECKING, Any

from val_scout.dao.app_schema import unpack
from val_scout.evaluate.evaluation import evaluate
from val_scout.export.build import run

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine

    from val_scout.export.build import Manifest


# an export with the evaluation computed here, as `jobs.cached_evaluation` hands it over
def run_export(build: Engine, out: Path, workers: int = 1) -> Manifest:
    with build.connect() as conn:
        evaluation = evaluate(conn, workers)
    return run(build, out, evaluation, workers)


# an answer row's body: the export holds each as its stored zstd frame
def body_of(row: dict) -> Any:
    return json.loads(unpack(row["payload"]))
