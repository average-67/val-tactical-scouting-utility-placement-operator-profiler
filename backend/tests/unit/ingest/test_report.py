from val_scout.ingest.report import IngestReport, veto_status


def game(series: str, number: int, map_: str, session: str = "1") -> dict:
    return {"series_id": series, "game_number": number, "map": map_, "session": session}


def step(series: str, seq: int, action: str, map_: str) -> dict:
    return {"series_id": series, "seq": seq, "action": action, "map": map_}


def test_veto_status_per_series() -> None:
    games = [
        game("a", 1, "bind"),
        game("a", 2, "lotus"),
        game("b", 1, "bind"),
        game("c", 1, "bind"),
        game("e", 1, "haven"),
        game("f", 1, "bind"),
        game("f", 3, "lotus"),
    ]
    vetoes = [
        step("a", 1, "ban", "split"),
        step("a", 2, "pick", "bind"),
        step("a", 3, "decider", "lotus"),
        step("b", 1, "pick", "haven"),
        step("c", 1, "pick", "bind"),
        step("c", 2, "decider", "lotus"),
        step("d", 1, "pick", "bind"),
        step("f", 1, "pick", "bind"),
        step("f", 2, "pick", "pearl"),
        step("f", 3, "decider", "lotus"),
    ]
    assert veto_status(games, vetoes) == {
        "a": "agree",
        "b": "differ",
        "c": "agree",
        "e": "games_only",
        "f": "agree",
    }


def test_checks_are_counted_with_sessions_and_rollbacks() -> None:
    listed = [game("a", 1, "bind"), game("a", 2, "bind", "2"), game("b", 1, "bind")]
    report = IngestReport()
    report.add_catalog(listed, listed[:1] + listed[2:])
    report.add_checks(listed[:1] + listed[2:], [step("a", 1, "pick", "bind")])
    assert report.counts["check:multi_session"] == 1
    assert report.counts["check:veto_agree"] == 1
    assert report.counts["check:veto_games_only"] == 1
