# the real `val-scout serve` in a subprocess, for the e2e tier
import os
import socket
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from typing import TYPE_CHECKING

import httpx2 as httpx
import pytest

if TYPE_CHECKING:
    from collections.abc import Generator

CONTRACT = Path(__file__).parents[3] / "contract" / "openapi.json"
STARTUP_S = 60


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@contextmanager
def server(app_db: Path, seed: str, password: str | None = None) -> Generator[str]:
    port = _free_port()
    env = {**os.environ, "PYTHONHASHSEED": seed}
    for name in ("VAL_SCOUT_PASSWORD", "VAL_SCOUT_APP_DB", "VAL_SCOUT_RATE_LIMIT"):
        env.pop(name, None)
    if password:
        env["VAL_SCOUT_PASSWORD"] = password
    command = [sys.executable, "-c", "from val_scout.cli import main; main()"]
    args = ["serve", "--data", str(app_db), "--port", str(port)]
    process = subprocess.Popen([*command, *args], env=env)  # noqa: S603
    url = f"http://127.0.0.1:{port}"
    try:
        deadline = time.monotonic() + STARTUP_S
        while time.monotonic() < deadline:
            try:
                httpx.get(url + "/api/health", timeout=1)
                break
            except httpx.TransportError:
                time.sleep(0.2)
        else:
            pytest.fail("server did not start")
        yield url
    finally:
        process.terminate()
        process.wait(timeout=10)
