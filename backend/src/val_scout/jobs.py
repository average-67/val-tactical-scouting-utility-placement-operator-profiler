# `val-scout ingest` and `val-scout export`: the CLI loads this module only when one of them runs,
# so `serve` and `openapi` import neither the ingest nor the export code.

import json
import logging
import time
from typing import TYPE_CHECKING

from val_scout.core.settings import BACKEND
from val_scout.dao.engine import connect
from val_scout.export.build import run, same_output
from val_scout.ingest.build import ingest

if TYPE_CHECKING:
    import argparse

log = logging.getLogger("val_scout")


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
    build = connect(args.build, read_only=True)
    try:
        manifest = run(build, args.out)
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
