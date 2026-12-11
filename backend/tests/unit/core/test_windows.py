from val_scout.core.windows import window_label


# the sheet names its window in words, not by its key
def test_window_label_reads_as_words() -> None:
    assert window_label("all") == "all games"
    assert window_label("patches-11.00-11.00") == "patch 11.00"
    assert window_label("patches-16.2-16.10") == "patches 16.2 to 16.10"
    assert window_label("2025") == "2025"
    assert window_label("vct-americas-stage-1-2025") == "vct-americas-stage-1-2025"
