# `val-scout ingest`, `export` and `evaluate`: the CLI loads this module only when one of them runs,
# so `serve` and `openapi` import neither the ingest nor the export code.

import contextlib
import json
import logging
import os
import time
from typing import TYPE_CHECKING

from pydantic import ValidationError

from val_scout.core.settings import BACKEND
from val_scout.dao.engine import connect
from val_scout.export.build import run, same_output
from val_scout.export.evaluation import EVALUATION_VERSION, evaluate, to_markdown
from val_scout.ingest.build import ingest
from val_scout.schemas.reference import Evaluation

if TYPE_CHECKING:
    import argparse
    from pathlib import Path

    from sqlalchemy import Engine

log = logging.getLogger("val_scout")


def worker_count(asked: int | None) -> int:
    return asked or max(1, (os.cpu_count() or 2) - 2)


def run_ingest(args: argparse.Namespace) -> int:
    if args.out.resolve().is_relative_to((BACKEND / "data").resolve()):
        log.error("ingest output must not be inside backend/data")
        return 1
    start = time.perf_counter()
    report = ingest(args.data, args.out, workers=args.workers)
    for line in report.lines():
        log.info("%s", line)
    log.info("%.0f s -> %s", time.perf_counter() - start, args.out)
    return 0


def run_export(args: argparse.Namespace) -> int:
    if same_output(args.build, args.out):
        log.error("export output must not replace the build database")
        return 1
    start = time.perf_counter()
    workers = worker_count(args.workers)
    build = connect(args.build, read_only=True)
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
    build = connect(args.build, read_only=True)
    try:
        with build.connect() as conn:
            evaluation = evaluate(conn, worker_count(args.workers))
    finally:
        build.dispose()
    evaluation_path(args.build).write_text(evaluation.model_dump_json())
    args.markdown.write_text(to_markdown(evaluation))
    for note in evaluation.habit_notes:
        log.info("%s %s: %s (%s teams)", note.key, note.side or "", note.value, note.teams)
    log.info("%.0f s -> %s", time.perf_counter() - start, args.markdown)
    return 0


def evaluation_path(build_db: Path) -> Path:
    # the version is in the name: bump it when the tests change but the notes keep their shape
    return build_db.with_suffix(f".evaluation-v{EVALUATION_VERSION}.json")


# The repeat tests take minutes on the real data: an export reuses a cache newer than the build.
def cached_evaluation(build_db: Path, build: Engine, workers: int = 1) -> Evaluation:
    path = evaluation_path(build_db)
    if path.exists() and path.stat().st_mtime >= build_db.stat().st_mtime:
        with contextlib.suppress(ValidationError):  # a cache of an older shape is redone
            return Evaluation.model_validate_json(path.read_text())
    with build.connect() as conn:
        evaluation = evaluate(conn, workers)
    try:
        path.write_text(evaluation.model_dump_json())
    except OSError as error:
        log.warning("evaluation cache not written to %s: %s", path, error)
    return evaluation
