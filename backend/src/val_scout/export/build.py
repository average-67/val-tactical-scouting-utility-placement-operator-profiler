# The app database holds results and statistics only, never GRID files, IDs or event streams
# (core/floor.py). Move into place only after the leak scan, so a deploy cannot pick up a leak.


import contextlib
import ctypes
import gc
import logging
import os
import pickle
import sys
import tempfile
import time
from concurrent.futures import ProcessPoolExecutor
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING

from val_scout.core.rules import (
    AIM_TEST,
    CARD_HOLDS_TEST,
    CONCENTRATION_TEST,
    OPERATOR_WINDOWS_TEST,
    REVIEW_LINES_TEST,
    SITE_READ_CASTS_TEST,
    WIN_CHANCE_TEST,
    WIN_UNDER_READY_TEST,
)
from val_scout.core.windows import ALL
from val_scout.dao import app_schema, run_cache
from val_scout.dao.build_store import write
from val_scout.dao.engine import BUILD_LIMIT, connect
from val_scout.export import answer_rows, claims, kept_rows, layout, map_jobs, passes
from val_scout.export.catalog_rows import teams
from val_scout.export.leak.payload import Finding, Known
from val_scout.export.leak.scan import scan
from val_scout.export.marks import Marks
from val_scout.schemas.enums import Feature, Weapon, weapon_feature
from val_scout.services import (
    habits,
    history,
    overview,
    players,
    protect,
    rating,
    reference,
    replay,
    review,
    rows,
    site_read,
)
from val_scout.services.operator import holds as operator
from val_scout.services.spots import build as spots
from val_scout.services.veto import history as veto

if sys.platform != "win32":
    import resource

log = logging.getLogger("val_scout")

# claim shares at once: each holds up to 2 GB; more of them next to this process do not fit 6 GB
CHECK_PROCESSES = 3


@contextmanager
def phase(name: str) -> Generator[None]:
    start = time.perf_counter()
    yield
    peak = (
        0 if sys.platform == "win32" else resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
    )
    log.info("phase %s %.1f s, peak %d MB", name, time.perf_counter() - start, peak)


if TYPE_CHECKING:
    from collections.abc import Generator

    from pydantic import BaseModel
    from sqlalchemy import Connection, Engine

    from val_scout.dao.build_pool import Jobs
    from val_scout.schemas.reference import Evaluation


@dataclass(frozen=True, slots=True)
class Manifest:
    answers: int
    rows: dict[str, int]  # per app table
    issues: tuple[Finding, ...]

    @property
    def findings(self) -> int:
        return len(self.issues)


def same_output(build: Path, out: Path) -> bool:
    return build.resolve() == out.resolve() or (
        build.exists() and out.exists() and build.samefile(out)
    )


def run(build: Engine, out: Path, evaluation: Evaluation, workers: int = 1) -> Manifest:
    if build.url.database and same_output(Path(build.url.database), out):
        msg = "export output must not replace the build database"
        raise ValueError(msg)
    out.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix=f".{out.name}.", suffix=".tmp", dir=out.parent)
    tmp = Path(name)
    os.close(fd)
    try:
        tmp.unlink()  # DuckDB creates its own database file.
        # one build connection for the export and the claims check: the check reuses its counts
        with build.connect() as conn:
            try:
                with phase("tables (all feature work)"):
                    tables = _tables(conn, evaluation, workers)
                with phase("write"):
                    counts = write(tables, tmp, app_schema.metadata)
                # the answers are in the file: the checks read them back, so free these (the
                # checks' processes hold their own copies)
                del tables
                if workers >= 2 and build.url.database:  # noqa: PLR2004
                    # the shares read the build database themselves: only their seed is kept
                    seed = dict(spots.located.packed)
                    run_cache.clear()
                    spots.located.packed.update(seed)
                _release_memory()
                app = connect(tmp, read_only=True, limit=BUILD_LIMIT)
                try:
                    with phase("checks (scan and claims)"):
                        issues = _checks(app, build, conn, workers, _basis(evaluation))
                finally:
                    app.dispose()
            finally:
                run_cache.clear()
        if not issues:
            tmp.replace(out)
        return Manifest(answers=counts["answers"], rows=counts, issues=tuple(issues))
    finally:
        tmp.unlink(missing_ok=True)


# the answers are written: hand the heap back to the system before the checks' processes start
def _release_memory() -> None:
    gc.collect()
    with contextlib.suppress(OSError, AttributeError):  # glibc only
        ctypes.CDLL("libc.so.6").malloc_trim(0)


# A share builds millions of objects and frees them without cycles; the collector, run again and
# again over the growing heap, made unpickling a seed 4 times slower, so it is off for a share.
@contextmanager
def _no_gc() -> Generator[None]:
    gc.disable()
    try:
        yield
    finally:
        gc.enable()


def _scan_file(path: Path, known: Known, share: tuple[int, int]) -> tuple[list[Finding], float]:
    start = time.perf_counter()
    app = connect(path, read_only=True, limit=BUILD_LIMIT)
    try:
        with _no_gc():
            return scan(app, known, share), time.perf_counter() - start
    finally:
        app.dispose()


# The leak scan and the claim check read the written database independently: with workers the
# scan runs in shares of the teams in other processes while the claims are counted here. The
# findings are the same either way; with workers they come share by share.
def _claim_share(
    written: Path,
    build_path: str,
    seed: list[bytes],
    share: tuple[int, int],
    basis: claims.Basis,
) -> tuple[list[Finding], float, float, int]:
    start = time.perf_counter()
    app = connect(written, read_only=True, limit=BUILD_LIMIT)
    build = connect(Path(build_path), read_only=True, limit=BUILD_LIMIT)
    try:
        with build.connect() as conn, _no_gc():
            for blob in seed:
                spots.located.seed(conn, pickle.loads(blob))  # noqa: S301 - our own bytes
            seeded = time.perf_counter() - start
            found = claims.check(app, build, conn, share, basis)
            return found, time.perf_counter() - start, seeded, spots.located.computed
    finally:
        app.dispose()
        build.dispose()


# The leak scan and the claim check read the written database independently: with workers each
# runs in shares of the teams in other processes (the claim shares get the export's spot search
# for their teams, so none clusters again). The findings are the same either way; with workers
# they come share by share.
def _checks(
    app: Engine, build: Engine, conn: Connection, workers: int, basis: claims.Basis
) -> list[Finding]:
    written = Path(str(app.url.database))
    known = Known.of(build, conn)
    path = build.url.database
    if workers < 2 or not path:  # noqa: PLR2004
        return [*scan(app, known), *claims.check(app, build, conn, basis=basis)]
    start = time.perf_counter()
    n = claims.shares(workers)
    ends: dict[str, list[float]] = {"claim": [], "scan": []}
    # at most `CHECK_PROCESSES`, one fewer than `workers`: claim shares (the longer work) first,
    # then the scan shares
    with ProcessPoolExecutor(
        max(1, min(workers - 1, CHECK_PROCESSES)), max_tasks_per_child=1
    ) as pool:
        claimed = [
            pool.submit(
                _claim_share,
                written,
                path,
                spots.located.packed.get(k, []),
                (k, n),
                basis,
            )
            for k in range(n)
        ]
        shares = [pool.submit(_scan_file, written, known, (k, n)) for k in range(n)]
        for name, group in (("claim", claimed), ("scan", shares)):
            for future in group:
                future.add_done_callback(
                    lambda _, stage=name: ends[stage].append(time.perf_counter())
                )
        found: list[Finding] = []
        for name, group in (("scan", shares), ("claim", claimed)):
            for k, future in enumerate(group):
                part, seconds, *seeding = future.result()
                found += part
                log.info("%s share %d of %d: %.1f s", name, k, n, seconds)
                if seeding:
                    log.info(
                        "claim share %d: seed unpickled in %.1f s, %d located recomputed",
                        k,
                        *seeding,
                    )
        log.info(
            "phase checks: last claim share %.1f s, last scan share %.1f s (overlapped)",
            max(ends["claim"]) - start,
            max(ends["scan"]) - start,
        )
        return found


def _marks(evaluation: Evaluation) -> Marks:
    return Marks(
        site_read.Markers(
            reference.evidence_of(evaluation.site_read.low),
            reference.evidence_for(evaluation, SITE_READ_CASTS_TEST),
        ),
        reference.evidence_for(evaluation, OPERATOR_WINDOWS_TEST),
        reference.evidence_for(evaluation, CONCENTRATION_TEST),
        reference.evidence_for(evaluation, CARD_HOLDS_TEST),
        reference.evidence_for(evaluation, AIM_TEST),
    )


def _basis(evaluation: Evaluation) -> claims.Basis:
    return claims.Basis(habits.strengths(evaluation), _marks(evaluation))


def _tables(conn: Connection, evaluation: Evaluation, workers: int) -> dict[str, list[tuple]]:
    groups = _groups(conn)
    opponents = passes.group(kept_rows.opponent_windows(conn), groups)
    # the maps run in the workers while this process does the rest
    marks = _marks(evaluation)
    with map_jobs.jobs(
        conn, {t: [*ws, *opponents.get(t, [])] for t, ws in groups.items()}, workers, marks
    ) as jobs:
        with phase("catalog"):
            tables: dict[str, list[tuple]] = {
                "catalog_teams": teams(conn),
                "catalog_windows": passes.window_counts(kept_rows.windows(conn)),
            }
        features = _features(conn, (groups, opponents), evaluation, jobs)
        with phase("filters and opponent rows"):
            found = (
                answer_rows.filters(conn, groups)
                + answer_rows.opponent_rows(conn, features)
                + features
            )
    with phase("layout, answers table, manifest"):
        layout.check(found)
        tables["answers"] = passes.answers_table(found)
        n_maps = len({k.game for k in kept_rows.windows(conn)})
        tables["manifest"] = passes.manifest(tables, kept_rows.data_cut(conn), n_maps)
    return tables


def _groups(conn: Connection) -> passes.Groups:
    return passes.group(kept_rows.windows(conn))


def _features(
    conn: Connection,
    groups: tuple[passes.Groups, passes.Groups],
    evaluation: Evaluation,
    jobs: Jobs[map_jobs.Job, map_jobs.MapRows],
) -> list[dict[str, object]]:
    with phase("windows of teams (this process, while the maps run)"):
        out = _windows_of_teams(conn, groups[0], groups[1], reference.served(evaluation))
    if jobs.pool is not None:  # the reads of the teams' windows are not held while the maps finish
        run_cache.clear()
    with phase("map jobs: wait for results and assemble"):
        out += map_jobs.assemble(conn, jobs.results())
    with phase("rating"):
        out += _rating_rows(conn, evaluation)
    with phase("history and replay"):
        out += _history_rows(conn, evaluation)
    with phase("review"):
        out += _review_rows(conn, evaluation)
    with phase("reference"):
        out.append(
            answer_rows.row(Feature.reference, passes.dump(reference.build(conn, evaluation)))
        )
    return out


def _rating_rows(conn: Connection, evaluation: Evaluation) -> list[dict[str, object]]:
    fit, by_team = rating.build(
        conn,
        (reference.evidence_for(evaluation, WIN_CHANCE_TEST), WIN_CHANCE_TEST),
        (reference.evidence_for(evaluation, WIN_UNDER_READY_TEST), WIN_UNDER_READY_TEST),
    )
    return [
        answer_rows.row(Feature.rating, passes.dump(fit)),
        *(
            answer_rows.row(Feature.rating, passes.dump(t), team=slug)
            for slug, t in by_team.items()
        ),
    ]


def _history_rows(conn: Connection, evaluation: Evaluation) -> list[dict[str, object]]:
    replays = replay.build(evaluation.replay)
    histories = history.build(conn, replay.keys(evaluation.replay))
    return [
        *(
            answer_rows.row(Feature.history, passes.dump(h), team=team, window=ALL)
            for team, h in histories.items()
        ),
        *(
            answer_rows.row(Feature.replay, passes.dump(r), team=team, window=ALL)
            for team, r in replays.items()
        ),
    ]


def _review_rows(conn: Connection, evaluation: Evaluation) -> list[dict[str, object]]:
    marker = reference.evidence_for(evaluation, REVIEW_LINES_TEST)
    return [
        answer_rows.row(Feature.review, passes.dump(r), team=team, window=ALL)
        for team, r in review.build(conn, marker).items()
    ]


def _weapon_models(
    conn: Connection, tid: str, window: str, m: str | None
) -> list[tuple[Feature, BaseModel | None]]:
    return [
        (weapon_feature(Feature.operator, w), operator.build(conn, tid, window, m, w))
        for w in Weapon
    ]


def _windows_of_teams(
    conn: Connection,
    groups: dict,
    opponents: dict | None = None,
    served: reference.Served | None = None,
) -> list[dict[str, object]]:
    served = served or reference.Served()
    ids = rows.team_ids(conn)
    out = []
    for team, by_window in groups.items():
        tid = ids[team]
        for window, kept_maps in by_window:
            for feature, model in (
                (Feature.players, players.build(conn, tid, window, None, served.survived)),
                (Feature.veto, veto.build(conn, tid, window)),
                (Feature.overview, overview.build(conn, tid, window)),
                (Feature.protect, protect.build(conn, tid, window, served.claims)),
                *_weapon_models(conn, tid, window, None),
            ):
                out.append(answer_rows.row(feature, passes.dump(model), team=team, window=window))
            for m in kept_maps:
                for feature, model in (
                    (Feature.players, players.build(conn, tid, window, m, pool=served.agent_pool)),
                    *_weapon_models(conn, tid, window, m),
                ):
                    out.append(
                        answer_rows.row(
                            feature, passes.dump(model), team=team, window=window, map=m
                        )
                    )
            for m in ("", *kept_maps):
                model = habits.build(conn, tid, window, m or None, served.strengths)
                if not m:
                    model = habits.with_recent(conn, tid, window, model, served.light_recent)
                out.append(
                    answer_rows.row(
                        Feature.habits, passes.dump(model), team=team, window=window, map=m
                    )
                )
    out += _opponent_answers(conn, opponents or {})
    passes.split_slices(out)
    return out


# the Operator against each opponent, by window name "<window>><opponent>" until `split_slices`
def _opponent_answers(conn: Connection, opponents: dict) -> list[dict[str, object]]:
    ids = rows.team_ids(conn)
    return [
        answer_rows.row(feature, passes.dump(model), team=team, window=window, map=m)
        for team, by_window in opponents.items()
        for window, kept_maps in by_window
        for m in ("", *kept_maps)
        for feature, model in _weapon_models(conn, ids[team], window, m or None)
    ]
