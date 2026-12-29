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
                "margin": 0.3 if "abcd"[i % 4] < "abcd"[(i + 1) % 4] else -0.3,
                "fits": True,
            }
        )
    return out


def test_a_stable_league_beats_a_coin_in_the_latest_season() -> None:
    note, _, bands = win_test(_results())
    assert note.value is not None
    assert note.value > 0
    assert note.low is not None
    assert note.low > 0
    assert note.hit is not None
    assert note.hit.total == note.maps
    assert note.league is not None
    assert note.league.total == note.maps
    assert sum(b.rate.total for b in bands) == 2 * note.maps


def test_no_ready_map_is_untested() -> None:
    note, under, bands = win_test(_results()[:6])
    assert (note.value, note.hit, bands) == (None, None, [])
    assert under.value is None


def test_the_maps_under_ten_have_their_own_test_row() -> None:
    results = _results()
    # a new team in 2026: its first map has no rating, the next two are under 10 maps
    for i in range(3):
        results.append(
            {
                "game": f"n{i}",
                "series": f"n{i}",
                "started_at": datetime(2026, 2, 1 + i, tzinfo=UTC),
                "first": "a",
                "second": "e",
                "winner": "a",
                "season": 2026,
                "margin": 0.3,
                "fits": True,
            }
        )
    note, under, _ = win_test(results)
    assert under.key == "win_estimate_under_ready"
    assert under.key != note.key
    assert (under.maps, note.maps) == (2, 60)
    assert under.hit is not None
    assert under.hit.total == 2
