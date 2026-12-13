from urllib.parse import quote

from val_scout.core.windows import is_opponent_window, opponent_key, patch_key


def test_a_range_key_is_url_safe() -> None:
    key = patch_key("11.04", "11.09", "cup-2025")
    assert key == "cup-2025~patches-11.04-11.09"
    assert quote(key, safe="~") == key


def test_an_opponent_window_is_told_by_its_key() -> None:
    assert is_opponent_window(opponent_key("all", "alpha"))
    assert not is_opponent_window("cup-2025~patches-11.04-11.09")
