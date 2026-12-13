from urllib.parse import quote

from val_scout.core.windows import patch_key, split_key


def test_a_patch_range_key_splits_into_base_and_ends() -> None:
    assert split_key("patches-11.04-11.09") == ("", "11.04", "11.09")
    assert split_key("2025~patches-11.04-11.04") == ("2025", "11.04", "11.04")
    assert split_key("vct-americas-stage-1-2025~patches-9.10-11.00") == (
        "vct-americas-stage-1-2025",
        "9.10",
        "11.00",
    )


def test_other_keys_are_not_patch_ranges() -> None:
    for key in ("all", "2025", "cup-2025", "patches-11.04", "patches-a-b", "2025~cup", "x~"):
        assert split_key(key) is None


def test_a_range_key_is_url_safe_and_round_trips() -> None:
    key = patch_key("11.04", "11.09", "cup-2025")
    assert key == "cup-2025~patches-11.04-11.09"
    assert quote(key, safe="") == key.replace("~", "%7E") or quote(key, safe="~") == key
    assert split_key(key) == ("cup-2025", "11.04", "11.09")
