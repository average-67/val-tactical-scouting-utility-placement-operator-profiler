import json
import subprocess
import sys
from typing import TYPE_CHECKING

from support.server import server

if TYPE_CHECKING:
    from pathlib import Path


# the real `val-scout mcp` in its own process, over the real server
def test_the_mcp_server_answers_over_stdio(app_db: Path) -> None:
    calls = [
        {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}},
        {"jsonrpc": "2.0", "method": "notifications/initialized"},
        {"jsonrpc": "2.0", "id": 2, "method": "tools/list"},
        {
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {"name": "get_overview", "arguments": {"team": "alpha"}},
        },
        {
            "jsonrpc": "2.0",
            "id": 4,
            "method": "tools/call",
            "params": {"name": "get_overview", "arguments": {"team": "nobody"}},
        },
    ]
    with server(app_db, "0") as url:
        command = [sys.executable, "-c", "from val_scout.cli import main; main()"]
        done = subprocess.run(  # noqa: S603
            [*command, "mcp", "--api", url],
            input="\n".join(json.dumps(c) for c in calls) + "\n",
            capture_output=True,
            text=True,
            check=True,
            timeout=60,
        )
    replies = [json.loads(line) for line in done.stdout.splitlines()]
    assert [r["id"] for r in replies] == [1, 2, 3, 4]
    assert any(t["name"] == "get_overview" for t in replies[1]["result"]["tools"])
    assert replies[2]["result"]["isError"] is False
    assert "record" in json.loads(replies[2]["result"]["content"][0]["text"])
    assert replies[3]["result"]["isError"] is True
    assert json.loads(replies[3]["result"]["content"][0]["text"])["code"] == "team_not_found"
