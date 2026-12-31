from urllib.parse import quote

from val_scout.core.windows import is_patch_window, patch_key, patch_range, window_scope


def test_patch_range_reads_bare_and_scoped_keys() -> None:
    assert patch_range("patches-11.04-11.09") == ((11, 4), (11, 9))
    assert patch_range("2025~patches-11.4-11.10") == ((11, 4), (11, 10))
    assert patch_range("cup-2025") is None


def test_window_scope_is_all_for_a_bare_key() -> None:
    assert window_scope("patches-11.04-11.09") == "all"
    assert window_scope("2025~patches-11.04-11.09") == "2025"
    assert window_scope("cup-2025") == "cup-2025"


def test_a_range_key_joins_scope_and_patches_and_is_url_safe() -> None:
    key = patch_key("11.04", "11.09", "cup-2025")
    assert key == "cup-2025~patches-11.04-11.09"
    assert quote(key, safe="~") == key
    assert is_patch_window(key)
    assert not is_patch_window("cup-2025")
