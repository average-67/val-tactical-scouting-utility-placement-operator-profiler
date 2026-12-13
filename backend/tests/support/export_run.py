from typing import TYPE_CHECKING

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
