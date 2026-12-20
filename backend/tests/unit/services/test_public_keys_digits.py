from val_scout.services.rows import _worded, slug


def test_a_name_of_digits_gets_a_word_so_it_never_reads_like_an_id() -> None:
    key = _worded(slug, "team")
    assert key("100") == "team-100"
    assert key("100 Thieves") == slug("100 Thieves")
