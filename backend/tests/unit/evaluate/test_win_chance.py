from datetime import UTC, datetime

from val_scout.evaluate.win_chance import score as win_test


def _results() -> list[dict]:
    out = []
    for i in range(120):
        year = 2025 if i < 60 else 2026
        out.append(
            {
                "game": f"g{i}",
                "series": f"s{i // 2}",
                "started_at": datetime(year, 1, 1 + i % 28, i // 28, tzinfo=UTC),
                "first": "abcd"[i % 4],
                "second": "abcd"[(i + 1) % 4],
                "winner": min("abcd"[i % 4], "abcd"[(i + 1) % 4]),
                "season": year,
            }
        )
    return out


def test_a_stable_league_beats_a_coin_in_the_latest_season() -> None:
    note, bands = win_test(_results())
    assert note.value is not None
    assert note.value > 0
    assert note.low is not None
    assert note.low > 0
    assert note.hit is not None
    assert note.hit.n == note.maps
    assert sum(b.rate.n for b in bands) == 2 * note.maps


def test_no_ready_map_is_untested() -> None:
    note, bands = win_test(_results()[:6])
    assert (note.value, note.hit, bands) == (None, None, [])
