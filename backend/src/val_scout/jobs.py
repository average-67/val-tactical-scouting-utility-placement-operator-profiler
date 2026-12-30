# The CLI imports this only for a job, so `serve` and `openapi` load no ingest or export code.

import contextlib
import json
import logging
import time
from typing import TYPE_CHECKING

from pydantic import ValidationError

from val_scout.core.rules import EXPORT_VERSION
from val_scout.core.settings import BACKEND
from val_scout.dao.build_reads.sources import SINCE, SOURCES
from val_scout.dao.engine import BUILD_LIMIT, connect
from val_scout.evaluate.evaluation import EVALUATION_VERSION, evaluate
from val_scout.evaluate.markdown import to_markdown
from val_scout.export.build import run, same_output
from val_scout.ingest.build import ingest
from val_scout.schemas.evaluation import Evaluation

if TYPE_CHECKING:
    import argparse
    from pathlib import Path

    from sqlalchemy import Engine

log = logging.getLogger("val_scout")


def run_ingest(args: argparse.Namespace) -> int:
    if args.out.resolve().is_relative_to((BACKEND / "data").resolve()):
        log.error("ingest output must not be inside backend/data")
        return 1
    start = time.perf_counter()
    report = ingest(
        args.data,
        args.out,
        workers=args.workers,
        open_access=args.open_access,
        opponents_since=args.opponents_since,
    )
    for line in report.lines():
        log.info("%s", line)
    log.info("%.0f s -> %s", time.perf_counter() - start, args.out)
    return 0


def run_export(args: argparse.Namespace) -> int:
    if same_output(args.build, args.out):
        log.error("export output must not replace the build database")
        return 1
    start = time.perf_counter()
    workers = args.workers
    build = connect(args.build, read_only=True, limit=BUILD_LIMIT)
    try:
        manifest = run(build, args.out, cached_evaluation(args.build, build, workers), workers)
    finally:
        build.dispose()
    log.info("rows: %s", json.dumps(manifest.rows, indent=2))
    if manifest.issues:
        for f in manifest.issues[:20]:
            log.error("leak scan: %s %s %s", f.table, f.where, f.rule)
        log.error("leak scan: %d findings; %s not written", manifest.findings, args.out)
        return 1
    size = args.out.stat().st_size
    log.info(
        "%.0f s, leak scan clean -> %s (%d bytes)", time.perf_counter() - start, args.out, size
    )
    return 0


def run_evaluate(args: argparse.Namespace) -> int:
    if same_output(args.build, args.markdown):
        log.error("evaluation output must not replace the build database")
        return 1
    start = time.perf_counter()
    build = connect(args.build, read_only=True, limit=BUILD_LIMIT)
    try:
        with build.connect() as conn:
            evaluation = evaluate(conn, args.workers)
    finally:
        build.dispose()
    evaluation_path(args.build).write_text(evaluation.model_dump_json(), encoding="utf-8")
    args.markdown.write_text(to_markdown(evaluation), encoding="utf-8")
    for note in evaluation.habit_notes:
        log.info("%s %s: %s (%s teams)", note.key, note.side or "", note.value, note.teams)
    log.info("%.0f s -> %s", time.perf_counter() - start, args.markdown)
    return 0


def evaluation_path(build_db: Path) -> Path:
    # what decides the result is in the name: the versions (bump EVALUATION_VERSION when the tests
    # change but the notes keep their shape, EXPORT_VERSION moves with the counting rules) and the
    # sources and first day the reads keep
    scope = f"{'+'.join(sorted(set(SOURCES)))}-{SINCE or 'all'}"
    return build_db.with_suffix(f".evaluation-v{EVALUATION_VERSION}-r{EXPORT_VERSION}-{scope}.json")


# The repeat tests take minutes on the real data: an export reuses a cache newer than the build.
def cached_evaluation(build_db: Path, build: Engine, workers: int = 1) -> Evaluation:
    path = evaluation_path(build_db)
    if path.exists() and path.stat().st_mtime >= build_db.stat().st_mtime:
        with contextlib.suppress(ValidationError):  # a cache of an older shape is redone
            return Evaluation.model_validate_json(path.read_text(encoding="utf-8"))
    with build.connect() as conn:
        evaluation = evaluate(conn, workers)
    try:
        path.write_text(evaluation.model_dump_json(), encoding="utf-8")
    except OSError as error:
        log.warning("evaluation cache not written to %s: %s", path, error)
    return evaluation
