import json
from types import SimpleNamespace

from support.relations import slice_players
from val_scout.export.passes import json_text, settle_windows

TREE = [("all", ["cup"]), ("all>b", ["cup>b"]), ("all>c", ["cup>c"])]


def row(window: str, n: int, opponent: str = "", m: str = "") -> dict[str, object]:
    return {
        "feature": "players",
        "team": "t",
        "window": window,
        "opponent": opponent,
        "map": m,
        "payload": json_text(slice_players(n, n)),
    }


# each opponent's slice is settled in its own windows, never against the base windows' cells
def test_each_opponent_slice_settles_on_its_own() -> None:
    rows = [
        row("all", 4),
        row("cup", 2),
        row("all", 3, "b"),  # 3 - 2 = 1: the slice leaks one map
        row("cup", 2, "b"),
        row("all", 4, "c"),
        row("cup", 2, "c"),
    ]
    before = [r["payload"] for r in rows]
    settle_windows(SimpleNamespace(tree=lambda _: TREE), rows)  # ty: ignore[invalid-argument-type]
    after = [r["payload"] for r in rows]
    assert [a == b for a, b in zip(after, before, strict=True)] == [True] * 3 + [False] + [True] * 2
    hidden = json.loads(str(rows[3]["payload"]))["players"][0]["maps"]
    assert hidden["hidden"]


# teams are settled apart, so settling them in other processes gives the same texts
def test_settling_in_processes_gives_the_same_texts() -> None:
    def rows() -> list[dict[str, object]]:
        found = [row("all", 4), row("cup", 2), row("all", 3, "b"), row("cup", 2, "b")]
        return [*found, *({**r, "team": "u"} for r in found), *({**r, "team": "v"} for r in found)]

    kept = SimpleNamespace(tree=lambda _: TREE)
    one, two = rows(), rows()
    settle_windows(kept, one)  # ty: ignore[invalid-argument-type]
    settle_windows(kept, two, workers=2)  # ty: ignore[invalid-argument-type]
    assert one == two
    assert one != rows()
