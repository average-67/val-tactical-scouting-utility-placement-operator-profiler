import argparse
import dataclasses
import importlib
import json
import logging
import sys
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path

from val_scout.api.app import contract, create_app, warm
from val_scout.core.settings import CONTRACT, REPO, TITLE, Settings
from val_scout.dao.catalog import Catalog
from val_scout.dao.engine import connect

log = logging.getLogger("val_scout")

type Command = Callable[[argparse.Namespace], int]


def run_mcp(args: argparse.Namespace) -> int:
    from val_scout.mcp.server import run

    settings = Settings.from_env()
    return run(args.api or settings.mcp_api, settings.password)


def run_open_access(args: argparse.Namespace) -> int:
    from val_scout.openaccess import sync  # only `open-access` needs it
    from val_scout.openaccess.client import Client, OpenAccessError

    settings = Settings.from_env()
    store = sync.Store(args.dir or settings.open_access_dir, TITLE)
    if args.action == "status":
        sys.stdout.write(json.dumps(sync.status(store), indent=2) + "\n")
        return 0
    try:
        counts = sync.sync(
            Client.from_settings(TITLE, settings), store, since=args.since, limit=args.limit
        )
    except OpenAccessError as e:
        sys.stderr.write(f"{e}\n")
        return 1
    log.info("open access %s: %s", TITLE, dict(counts))
    return 0


# Keep ingest and export imports out of serve and openapi.
def _job(name: str) -> Command:
    def run(args: argparse.Namespace) -> int:
        command: Command = getattr(importlib.import_module("val_scout.jobs"), name)
        return command(args)

    return run


def run_openapi(args: argparse.Namespace) -> int:
    text = json.dumps(contract(), indent=2, sort_keys=True) + "\n"
    if not args.check:
        args.out.write_text(text)
        return 0
    if not args.out.exists() or args.out.read_text() != text:
        log.error("%s is out of date: run `uv run val-scout openapi`", args.out)
        return 1
    return 0


def run_serve(args: argparse.Namespace) -> int:
    settings = Settings.from_env()
    if args.data:
        settings = dataclasses.replace(settings, app_db=args.data)
    if not settings.app_db.is_file():
        sys.stderr.write(f"{settings.app_db} not found: run `val-scout export` first\n")
        return 1
    engine = connect(settings.app_db, read_only=True)
    try:
        Catalog(engine).teams()  # an export of older code raises here, naming `export`
    except RuntimeError as e:
        sys.stderr.write(f"{e}\n")
        return 1
    finally:
        engine.dispose()
    import uvicorn  # only `serve` needs it: the other commands start without it

    app = create_app(settings)
    warm(app)
    uvicorn.run(app, host=args.host, port=args.port)
    return 0


# worker processes by default, from measured peaks under a 6 GB cap (docs/decisions.md); the same
# counts as the League app
WORKERS = {"ingest": 6, "export": 6, "evaluate": 6}


def workers_help(command: str) -> str:
    return f"worker processes (default {WORKERS[command]}; 1 runs in one process)"


def parser() -> argparse.ArgumentParser:
    settings = Settings.from_env()
    root = argparse.ArgumentParser(prog="val-scout")
    sub = root.add_subparsers(dest="command", required=True)
    i = sub.add_parser("ingest", help="read the GRID data into the build database")
    i.add_argument("--data", type=Path, default=settings.data_dir)
    i.add_argument("--out", type=Path, default=settings.build_db)
    i.add_argument("--workers", type=int, default=WORKERS["ingest"], help=workers_help("ingest"))
    i.add_argument(
        "--open-access",
        type=Path,
        default=settings.open_access_dir,
        help="the Open Access series states, a second source (skipped when the folder is missing)",
    )
    i.set_defaults(run=_job("run_ingest"))
    o = sub.add_parser("openapi", help="write contract/openapi.json from the API")
    o.add_argument("--out", type=Path, default=CONTRACT)
    o.add_argument("--check", action="store_true", help="fail when the contract is out of date")
    o.set_defaults(run=run_openapi)
    x = sub.add_parser("export", help="write the aggregate-only app database, then leak-scan it")
    x.add_argument("--build", type=Path, default=settings.build_db)
    x.add_argument("--out", type=Path, default=settings.app_db)
    x.add_argument("--workers", type=int, default=WORKERS["export"], help=workers_help("export"))
    x.set_defaults(run=_job("run_export"))
    e = sub.add_parser("evaluate", help="run the habit repeat tests for the accuracy page and docs")
    e.add_argument("--build", type=Path, default=settings.build_db)
    e.add_argument("--markdown", type=Path, default=REPO / "docs/evaluation.md")
    e.add_argument(
        "--workers", type=int, default=WORKERS["evaluate"], help=workers_help("evaluate")
    )
    e.set_defaults(run=_job("run_evaluate"))
    v = sub.add_parser("serve", help="serve the API over the app database")
    v.add_argument(
        "--data",
        type=Path,
        default=None,
        help="the app database (default: VAL_SCOUT_APP_DB, else backend/data/app.duckdb)",
    )
    v.add_argument("--host", default="127.0.0.1")
    v.add_argument("--port", type=int, default=8200)
    v.set_defaults(run=run_serve)
    m = sub.add_parser(
        "mcp", help="serve the read endpoints as MCP tools over stdio, for a running `serve`"
    )
    m.add_argument(
        "--api", default=None, help="the API address (default: VAL_SCOUT_API, else :8200)"
    )
    m.set_defaults(run=run_mcp)
    a = sub.add_parser(
        "open-access",
        help="download VALORANT GRID Open Access data outside the repo (sync), or show it",
    )
    a.add_argument("action", choices=("sync", "status"))
    a.add_argument(
        "--dir",
        type=Path,
        default=None,
        help="where the data goes (default: GRID_OA_DIR/val, else ../grid-open-access/val)",
    )
    a.add_argument(
        "--since",
        type=lambda v: datetime.fromisoformat(v).replace(tzinfo=UTC),
        default=None,
        help="list series scheduled from this date (default: all on the first run)",
    )
    a.add_argument("--limit", type=int, default=None, help="fetch at most this many states")
    a.set_defaults(run=run_open_access)
    return root


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    args = parser().parse_args(argv)
    command: Command = args.run
    return command(args)


if __name__ == "__main__":
    raise SystemExit(main())
