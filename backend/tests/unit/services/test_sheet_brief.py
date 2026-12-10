from support.spots import spot
from val_scout.core.evidence import Rate
from val_scout.schemas.enums import HabitKey, Unit
from val_scout.schemas.matchup import OperatorSummary
from val_scout.schemas.sheet import Chip, SheetMap, SheetOut
from val_scout.schemas.veto import VetoMap
from val_scout.services import sheet_brief


def r(x: int, n: int, unit: Unit = Unit.rounds, *, hidden: bool = False) -> Rate:
    return Rate(x=x, n=n, unit=unit, hidden=hidden)


def sheet_map(name: str, *, hidden: bool = False) -> SheetMap:
    return SheetMap(
        map=name,
        veto=VetoMap(
            map=name,
            bans=r(3, 4, Unit.series),
            picks=r(0, 4, Unit.series),
            first_bans=r(2, 4, Unit.series),
            decider=r(1, 4, Unit.series),
        ),
        pistol=r(0, 0, hidden=hidden),
        post_plant=r(9, 12),
        chips=[Chip(field=HabitKey.post_plant, repeats=True)],
        comp=["Jett", "Sova", "Žižek"],
        operator=OperatorSummary(hold=r(5, 20), main_holder="Ольга"),
        defaults=[spot(1, 4, 9)],
        counters=[],
    )


def brief(*, hidden: bool = False) -> sheet_brief.Brief:
    out = SheetOut(maps=[sheet_map("lotus", hidden=hidden), sheet_map("bind")])
    return sheet_brief.build("Alpha", "Beta", "cup", "Cup 2026", out)


def text(b: sheet_brief.Brief) -> str:
    cells = [c for t in b.tables for row in (t.header, *t.rows) for c in row]
    return "\n".join([b.title, b.subtitle, *b.takeaways, *cells])


def test_title_names_both_teams_window_and_data_date() -> None:
    b = brief()
    assert "Alpha" in b.title
    assert "Beta" in b.title
    assert "cup" in b.subtitle
    assert "Cup 2026" in b.subtitle


def test_every_figure_carries_its_sample() -> None:
    b = brief()
    assert "9/12 rounds" in text(b)
    assert "3/4 series" in text(b)
    assert "5/20 rounds" in text(b)


def test_three_to_five_takeaways_in_plain_words() -> None:
    b = brief()
    assert 3 <= len(b.takeaways) <= 5
    assert "p=" not in text(b)


def test_hidden_values_stay_hidden() -> None:
    assert sheet_brief.show(r(0, 0, hidden=True)) == "hidden"
    assert "0/0" not in " ".join(c for t in brief(hidden=True).tables[1].rows[:1] for c in t)


def test_names_pass_through_unchanged() -> None:
    assert "Ольга" in text(brief())


def test_an_empty_sample_says_no_data() -> None:
    assert sheet_brief.show(r(0, 0)) == "no data"


def test_thin_note_names_the_unit() -> None:
    assert sheet_brief.show(r(3, 4, Unit.series)) == "3/4 series (few series)"
    assert sheet_brief.show(r(3, 4)) == "3/4 rounds (few rounds)"
