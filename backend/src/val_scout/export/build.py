# The app database contains aggregates only, subject to the privacy floor (core/floor.py).
# Move into place only after the leak scan, so a deploy cannot pick up a leak.


import os
import tempfile
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING

from val_scout.dao import app_schema, run_cache
from val_scout.dao.answers import AnswerKey
from val_scout.dao.build_store import write
from val_scout.dao.engine import connect
from val_scout.evaluate.evaluation import evaluate
from val_scout.export import answers, claims, keep, layout, map_jobs, passes
from val_scout.export.catalog_rows import outlines, teams
from val_scout.export.leak.payload import Finding, Known
from val_scout.export.leak.scan import scan
from val_scout.export.privacy.kept import KeptUnits
from val_scout.export.privacy.settle import publish_habits
from val_scout.schemas.enums import Feature, Weapon, weapon_feature
from val_scout.services import habits, overview, players, reference, rows
from val_scout.services.operator import operator
from val_scout.services.veto import veto

if TYPE_CHECKING:
    from pydantic import BaseModel
    from sqlalchemy import Connection, Engine

    from val_scout.export.pool import Jobs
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


# Without a cached evaluation the export runs the repeat tests itself.
def run(
    build: Engine, out: Path, evaluation: Evaluation | None = None, workers: int = 1
) -> Manifest:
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
                tables = _tables(conn, evaluation or evaluate(conn, workers), workers)
                counts = write(tables, tmp, app_schema.metadata)
                app = connect(tmp, read_only=True)
                try:
                    issues = _checks(app, build, conn, tmp, workers)
                finally:
                    app.dispose()
            finally:
                run_cache.clear()
        if not issues:
            tmp.replace(out)
        return Manifest(answers=counts["answers"], rows=counts, issues=tuple(issues))
    finally:
        tmp.unlink(missing_ok=True)


def _scan_file(path: Path, known: Known, share: tuple[int, int]) -> list[Finding]:
    app = connect(path, read_only=True)
    try:
        return scan(app, known, share)
    finally:
        app.dispose()


# The leak scan and the claim check read the written database independently: with workers the
# scan runs in shares of the teams in other processes while the claims are counted here. The
# findings are the same either way; with workers they come share by share.
def _checks(
    app: Engine, build: Engine, conn: Connection, written: Path, workers: int
) -> list[Finding]:
    known = Known.of(build, conn)
    if workers < 2:  # noqa: PLR2004
        return [*scan(app, known), *claims.check(app, build, conn)]
    with ProcessPoolExecutor(workers) as pool:
        shares = [pool.submit(_scan_file, written, known, (k, workers)) for k in range(workers)]
        claimed = claims.check(app, build, conn)
        return [*(f for share in shares for f in share.result()), *claimed]


def _tables(conn: Connection, evaluation: Evaluation, workers: int) -> dict[str, list[tuple]]:
    groups = _groups(conn)
    opponents = passes.group(keep.opponent_windows(conn), groups)
    suppressed: list[dict[str, object]] = []
    # the maps run in the workers while this process does the rest
    with map_jobs.jobs(
        conn, {t: [*ws, *opponents.get(t, [])] for t, ws in groups.items()}, workers
    ) as jobs:
        tables: dict[str, list[tuple]] = {"catalog_teams": teams(conn)}
        tables["outline"], tables["labels"] = outlines(conn)
        tables["catalog_windows"] = passes.window_counts(keep.windows(conn))
        features = _features(conn, (groups, opponents), suppressed, evaluation, jobs)
        found = answers.filters(conn, groups) + answers.opponent_rows(conn, features) + features
    layout.check(found)
    # keys the floor left out, without counts: the API tells "too few" from "none"
    tables["suppressed"] = [tuple(AnswerKey.of_row(r)) for r in suppressed]
    tables["answers"] = passes.answers_table(found)
    n_maps = len({k.game for k in keep.windows(conn)})
    tables["manifest"] = passes.manifest(tables, keep.data_cut(conn), n_maps)
    return tables


def _groups(conn: Connection) -> passes.Groups:
    return passes.group(keep.windows(conn))


def _features(
    conn: Connection,
    groups: tuple[passes.Groups, passes.Groups],
    suppressed: list[dict[str, object]],
    evaluation: Evaluation,
    jobs: Jobs[map_jobs.Job, map_jobs.MapRows],
) -> list[dict[str, object]]:
    out = _windows_of_teams(conn, groups[0], suppressed, groups[1])
    out += map_jobs.assemble(conn, jobs.results())
    passes.settle_windows(KeptUnits.of(conn), [r for r in out if r["feature"] == Feature.spots])
    out.append(answers.row(Feature.reference, passes.dump(reference.build(conn, evaluation))))
    return out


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
    suppressed: list[dict[str, object]],
    opponents: dict | None = None,
) -> list[dict[str, object]]:
    ids = rows.team_ids(conn)
    out = []
    for team, by_window in groups.items():
        tid = ids[team]
        for window, kept_maps in by_window:
            for feature, model in (
                (Feature.players, players.build(conn, tid, window)),
                (Feature.veto, veto.build(conn, tid, window)),
                (Feature.overview, overview.build(conn, tid, window)),
                *_weapon_models(conn, tid, window, None),
            ):
                out.append(answers.row(feature, passes.dump(model), team=team, window=window))
                # a veto over one vetoed series is left out by the floor; over none, no data
                if (
                    feature == Feature.veto
                    and model is None
                    and len(veto.series(conn).get((tid, window), [])) == 1
                ):
                    suppressed.append(answers.row(feature, None, team=team, window=window))
            for m in kept_maps:
                for feature, model in (
                    (Feature.players, players.build(conn, tid, window, m)),
                    *_weapon_models(conn, tid, window, m),
                ):
                    out.append(
                        answers.row(feature, passes.dump(model), team=team, window=window, map=m)
                    )
            found = {m: habits.build(conn, tid, window, m or None) for m in ("", *kept_maps)}
            for m, body in publish_habits(found).items():
                out.append(
                    answers.row(
                        Feature.habits, passes.json_text(body), team=team, window=window, map=m
                    )
                )
    out += _opponent_answers(conn, opponents or {})
    passes.settle_windows(KeptUnits.of(conn), out)
    passes.split_slices(out)
    return out


# the Operator against each opponent, by window name "<window>><opponent>" until it is settled
def _opponent_answers(conn: Connection, opponents: dict) -> list[dict[str, object]]:
    ids = rows.team_ids(conn)
    return [
        answers.row(feature, passes.dump(model), team=team, window=window, map=m)
        for team, by_window in opponents.items()
        for window, kept_maps in by_window
        for m in ("", *kept_maps)
        for feature, model in _weapon_models(conn, ids[team], window, m or None)
    ]
