import os
import socket
import subprocess
import sys
import time
from contextlib import contextmanager
from typing import TYPE_CHECKING, Any

import httpx2 as httpx
import pytest

from support.urls import GETS

if TYPE_CHECKING:
    from collections.abc import Generator

STARTUP_S = 60
OURS = {"APP_PASSWORD", "CLIENT_IP_HEADER", "CORS_ORIGINS", "LOGOS_URL", "RATE_LIMIT"}


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@contextmanager
def server(database_url: str, seed: str, password: str | None = None) -> Generator[str]:
    port = _free_port()
    env = {k: v for k, v in os.environ.items() if k not in OURS}
    env |= {"PYTHONHASHSEED": seed, "DATABASE_URL": database_url}
    if password:
        env["APP_PASSWORD"] = password
    command = [sys.executable, "-c", "from val_scout.cli import main; main()"]
    args = ["serve", "--port", str(port)]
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


def answers(url: str, gets: list[str] = GETS) -> dict[str, Any]:
    out: dict[str, Any] = {}
    with httpx.Client(base_url=url, timeout=30) as client:
        for path in gets:
            r = client.get(path)
            assert r.status_code == 200, (path, r.text)
            out[path] = r.json()
    return out
