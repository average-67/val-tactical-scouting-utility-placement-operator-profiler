import argparse
import logging
import os
import sys
import time
from pathlib import Path

import psycopg

from grid_loader import update
from grid_loader.database.connection import BusyError
from grid_loader.database.known import EmptyDatabaseError
from grid_loader.database.log import Changes, RefusedError
from grid_loader.database.write import CheckFailedError
from grid_loader.grid.client import Client, GridError
from grid_loader.settings import Folders, SettingsError, database_url
from vantage_database import migrate

HACKATHON = "../stl-hackathon-2026-grid-starter"
OPEN_ACCESS = "../grid-open-access"
EXPECTED = (
    BusyError,
    CheckFailedError,
    EmptyDatabaseError,
    GridError,
    RefusedError,
    SettingsError,
    psycopg.Error,
)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    options = _parser().parse_args()
    started = time.monotonic()
    try:
        changes = _run(options)
    except EXPECTED as e:
        sys.exit(f"{type(e).__name__}: {e}")
    else:
        _report(changes, time.monotonic() - started)


def _report(changes: Changes | None, seconds: float) -> None:
    if changes is None:
        print("The tables are up to date.")
        return
    print(f"{changes}, {seconds:.0f} s")
    for problem in changes.problems:
        print(f"To look at: {problem}")


def _run(options: argparse.Namespace) -> Changes | None:
    url = database_url()
    match options.command:
        case "migrate":
            return migrate(url)
        case "nightly":
            return update.load_new(url, Client.from_env(), accept=options.accept)
        case "load":
            folders = Folders.checked(options.hackathon, options.open_access)
            return update.load(url, folders, accept=options.accept)
        case _:
            return update.plan(url, Folders.checked(options.hackathon, options.open_access))


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="grid-loader", description="Fills the database of DATABASE_URL with GRID's matches."
    )
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("migrate", help="make the tables and views, or bring them up to date")
    nightly = commands.add_parser("nightly", help="load what GRID changed since the last update")
    load = commands.add_parser("load", help="load every match file of this computer")
    plan = commands.add_parser("plan", help="only say what `load` would change")
    for command in (load, plan):
        for name, variable, folder, content in (
            ("--hackathon", "STL_DATA_DIR", HACKATHON, "the hackathon download"),
            ("--open-access", "GRID_OA_DIR", OPEN_ACCESS, "GRID Open Access, if you have one"),
        ):
            usual = os.environ.get(variable) or folder
            command.add_argument(
                name,
                type=Path,
                default=Path(usual),
                help=f"folder of {content} ({variable}, now {usual})",
            )
    for command in (load, nightly):
        command.add_argument(
            "--accept", default="", metavar="REASON", help="allow an unusually large change"
        )
    return parser


if __name__ == "__main__":
    main()
