import argparse
import json
import logging
import time
from collections.abc import Callable
from pathlib import Path

from val_scout.core.game import NAME, PORT
from val_scout.core.settings import CONTRACT, EVALUATION_MD, SOURCE, Settings

log = logging.getLogger("val_scout")

type Command = Callable[[argparse.Namespace], int]

WORKERS = 6


def run_openapi(args: argparse.Namespace) -> int:
    from val_scout.api.app import contract

    text = json.dumps(contract(), indent=2, sort_keys=True) + "\n"
    if not args.check:
        args.out.write_text(text, encoding="utf-8")
        return 0
    if not args.out.exists() or args.out.read_text(encoding="utf-8") != text:
        log.error("%s is out of date: run `uv run %s openapi`", args.out, NAME)
        return 1
    return 0


def run_serve(args: argparse.Namespace) -> int:
    import uvicorn

    uvicorn.run(
        "val_scout.api.app:create_app",
        factory=True,
        host=args.host,
        port=args.port,
        reload=args.reload,
        reload_dirs=[str(SOURCE)] if args.reload else None,
    )
    return 0


def run_evaluate(args: argparse.Namespace) -> int:
    from val_scout.dao.loads import save_evaluation
    from val_scout.dao.store import connect
    from val_scout.evaluate.evaluation import run
    from val_scout.evaluate.markdown import to_markdown
    from val_scout.services.live import accuracy

    started = time.perf_counter()
    url = Settings.from_env().database_url
    evaluation = run(url, args.workers)
    found = accuracy.build(evaluation)
    args.markdown.write_text(to_markdown(evaluation), encoding="utf-8")
    engine = connect(url, read_only=False)
    try:
        save_evaluation(engine, evaluation)
    finally:
        engine.dispose()
    log.info("%.0f s -> %s", time.perf_counter() - started, args.markdown)
    differences = accuracy.differences(found) if args.strict else []
    for line in differences:
        log.error("%s", line)
    return 1 if differences else 0


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(prog=NAME)
    sub = root.add_subparsers(dest="command", required=True)

    def add(name: str, run: Command, about: str) -> argparse.ArgumentParser:
        command = sub.add_parser(name, help=about)
        command.set_defaults(run=run)
        return command

    p = add("serve", run_serve, "serve the API over the database")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=PORT)
    p.add_argument("--reload", action="store_true", help="start again when the code changes")

    p = add("evaluate", run_evaluate, "score every call the app makes on games its rules never saw")
    p.add_argument("--markdown", type=Path, default=EVALUATION_MD)
    p.add_argument("--workers", type=int, default=WORKERS)
    p.add_argument("--strict", action="store_true", help="fail when a call did not hold here")

    p = add("openapi", run_openapi, "write contract/openapi.json from the API")
    p.add_argument("--out", type=Path, default=CONTRACT)
    p.add_argument("--check", action="store_true", help="fail when the contract is out of date")

    return root


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    args = parser().parse_args(argv)
    command: Command = args.run
    return command(args)


if __name__ == "__main__":
    raise SystemExit(main())
