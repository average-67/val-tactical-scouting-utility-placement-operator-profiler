from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.windows import window_label
from val_scout.schemas.enums import HabitKey, SpotHabit

if TYPE_CHECKING:
    from collections.abc import Sequence

    from val_scout.core.evidence import Rate
    from val_scout.schemas.sheet import SheetMap, SheetOut

TAKEAWAYS = 5


@dataclass(frozen=True)
class Table:
    heading: str
    header: tuple[str, ...]
    rows: Sequence[tuple[str, ...]]


@dataclass(frozen=True)
class Brief:
    title: str
    subtitle: str
    takeaways: list[str]
    tables: list[Table]


# a hidden value is shown as the app shows it: hidden, never a recomputed count
def show(rate: Rate | None) -> str:
    if rate is None:
        return "-"
    if rate.hidden:
        return "hidden"
    if not rate.n:
        return "no data"
    thin = f" (few {rate.unit})" if rate.thin else ""
    return f"{rate.x}/{rate.n} {rate.unit}{thin}"


def _repeats(m: SheetMap, key: HabitKey) -> str:
    chip = next((c for c in m.chips if c.field == key), None)
    if chip is None:
        return ""
    return " - repeats" if chip.repeats else " - history only"


def _takeaways(maps: list[SheetMap]) -> list[str]:
    out = []
    if maps:
        out.append("Likely maps, most played first: " + ", ".join(m.map for m in maps) + ".")
    # max keeps the first of equal shares, so ties stay in pool order
    banned = [(m.map, m.veto.bans) for m in maps if m.veto and not m.veto.bans.hidden]
    banned = [b for b in banned if b[1].n]
    if banned:
        name, bans = max(banned, key=lambda b: b[1].x / b[1].n)
        out.append(f"Bans {name} most often: {show(bans)}.")
    planted = [m for m in maps if not m.post_plant.hidden and m.post_plant.n]
    if planted:
        top = max(planted, key=lambda m: m.post_plant.x / m.post_plant.n)
        out.append(f"Best after the plant on {top.map}: won {show(top.post_plant)}.")
    holder = next((m for m in maps if m.operator.main_holder), None)
    if holder:
        held = (
            f", held on {holder.map} in {show(holder.operator.hold)}"
            if holder.operator.hold
            else ""
        )
        out.append(f"Main Operator player: {holder.operator.main_holder}{held}.")
    for m in maps:
        for s in m.defaults:
            if s.habit == SpotHabit.theirs:
                out.append(
                    f"Setup that repeats on {m.map}: {s.agent} {s.ability} on {s.side}, "
                    f"{show(s.rounds)}."
                )
                return out[:TAKEAWAYS]
    return out[:TAKEAWAYS]


def build(team: str, opponent: str, window: str, data_cut: str, sheet: SheetOut) -> Brief:
    maps = sheet.maps
    veto = [
        (m.map, show(m.veto.bans), show(m.veto.picks), show(m.veto.first_bans))
        if m.veto
        else (m.map, "-", "-", "-")
        for m in maps
    ]
    habits = [
        (
            m.map,
            show(m.pistol) + _repeats(m, HabitKey.pistol),
            show(m.post_plant) + _repeats(m, HabitKey.post_plant),
            show(m.operator.hold),
            m.operator.main_holder or "-",
        )
        for m in maps
    ]
    comps = [(m.map, ", ".join(m.comp) or "-") for m in maps]
    setups = [
        (m.map, str(s.side), f"{s.agent} {s.ability}", show(s.rounds), show(s.league))
        for m in maps
        for s in m.defaults
    ]
    counters = [
        (
            m.map,
            c.ability,
            show(c.hit),
            ", ".join(f"{n.ability} {show(n.count)}" for n in c.near) or "-",
        )
        for m in maps
        for c in m.counters
    ]
    tables = [
        Table("Map pool and veto", ("Map", "Banned", "Picked", "First ban"), veto),
        Table(
            "Habits",
            ("Map", "Pistol rounds won", "Won after plant", "Operator held", "Main holder"),
            habits,
        ),
        Table("Top composition", ("Map", "Agents"), comps),
        Table("Busiest setups", ("Map", "Side", "Ability", "Team", "Other teams"), setups),
        Table(
            "Counters to their defense",
            ("Map", "Their ability", "Their rounds", "Our attack casts near it"),
            counters,
        ),
    ]
    return Brief(
        title=f"{team} vs {opponent}: pre-match brief",
        subtitle=f"Window: {window_label(window)}. Data up to: {data_cut}.",
        takeaways=_takeaways(maps),
        tables=[t for t in tables if t.rows],
    )
