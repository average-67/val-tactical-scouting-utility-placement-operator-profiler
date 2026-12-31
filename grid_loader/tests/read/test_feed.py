from typing import TYPE_CHECKING

import pytest

from fake_files import FakeFeed, FakeMatch, FakeTeam, day, write_lines
from grid_loader.read.feed import events as feeds
from grid_loader.read.feed.damage import DamageMeter, Hit

if TYPE_CHECKING:
    from pathlib import Path

    from grid_loader.read.feed.events import Feed
    from grid_loader.read.models import Json

MATCH = FakeMatch("m1", FakeTeam("10", "Blue"), FakeTeam("20", "Red"), day(3, 1))
FIRST = MATCH.game_id(1)


def _read(folder: Path, lines: list[Json]) -> Feed:
    path = folder / "feed.jsonl.zst"
    write_lines(path, lines)
    return feeds.read(path, frozenset({"blade-storm"}))


def _with(lines: list[Json], after: str, *new: Json) -> list[Json]:
    place = next(i for i, line in enumerate(lines) if line["events"][0]["type"] == after) + 1
    at = lines[place - 1]["occurredAt"]
    return [*lines[:place], *({"occurredAt": at, "events": [e]} for e in new), *lines[place:]]


def _id_of(lines: list[Json], kind: str) -> str:
    return next(e["id"] for line in lines for e in line["events"] if e["type"] == kind)


def test_a_feed_gives_every_round_with_its_events(tmp_path: Path) -> None:
    feed = _read(tmp_path, FakeFeed(MATCH).write())
    rounds = feed.rounds_of(FIRST)
    assert [r.number for r in rounds] == [1, 2, 3]
    assert [(k.killer, k.victim, k.weapon, k.helpers) for k in rounds[0].kills] == [
        ("10-1", "20-1", "vandal", ["10-2"])
    ]
    assert [s.hit for s in rounds[0].shots] == [Hit("vandal", 150, "head")]
    assert [f.kind for f in rounds[0].falls] == ["self", "revived"]
    assert [act.action for act in rounds[0].spike] == ["planted"]
    assert [len(r.timeouts) for r in rounds] == [0, 0, 1]
    assert rounds[0].loadouts["10-0"].has_used_ultimate
    assert rounds[0].loadouts["10-0"].unused == {"tailwind": 1}
    assert feed.last_state["games"][0]["id"] == FIRST


@pytest.mark.parametrize(
    ("kind", "name"),
    [
        ("player-killed-player", "kills"),
        ("player-damaged-player", "shots"),
        ("player-completed-captureUltimateOrb", "orbs"),
        ("player-completed-plantBomb", "spike"),
    ],
)
def test_an_event_grid_took_back_does_not_count(tmp_path: Path, kind: str, name: str) -> None:
    lines = FakeFeed(MATCH).write()
    correction = {"id": "x", "type": "player-!any-thing", "revertedEventId": _id_of(lines, kind)}
    first = _read(tmp_path, _with(lines, kind, correction)).rounds_of(FIRST)[0]
    assert getattr(first, name) == []


def test_a_round_grid_took_back_is_left_out(tmp_path: Path) -> None:
    lines = FakeFeed(MATCH).write()
    undone = _id_of(lines, "game-started-round")
    correction = {"id": "x", "type": "game-!started-round", "revertedEventId": undone}
    feed = _read(tmp_path, _with(lines, "game-ended-round", correction))
    assert [r.number for r in feed.rounds_of(FIRST)] == [2, 3]
    assert [void.game for void in feed.voids] == [FIRST]


def test_a_map_grid_took_back_leaves_no_gap_in_the_vetoes(tmp_path: Path) -> None:
    lines = FakeFeed(MATCH).write()
    undone = _id_of(lines, "team-picked-map")
    correction = {"id": "x", "type": "team-!picked-map", "revertedEventId": undone}
    steps = _read(tmp_path, _with(lines, "series-picked-map", correction)).veto_steps
    assert [(s.number, s.action, s.map) for s in steps] == [
        (1, "pick", "bind"),
        (2, "decider", "haven"),
    ]


def test_damage_is_what_grew_since_the_shot_before() -> None:
    def dealt(amount: int, part: str) -> Json:
        kinds = [
            {"type": "enemyDamage", "damageAmount": amount},
            {"type": "teamDamage", "damageAmount": 5},
        ]
        return {
            "damageDealtSources": [{"source": {"name": "vandal"}, "damageTypes": kinds}],
            "damageDealtTargets": [{"target": {"name": part}, "damageTypes": kinds}],
        }

    meter = DamageMeter()
    assert meter.read("e1", "a", dealt(40, "body")) == [Hit("vandal", 40, "body")]
    assert meter.read("e2", "a", dealt(100, "body")) == [Hit("vandal", 60, "body")]
    meter.take_back("e2")
    assert meter.read("e3", "a", dealt(80, "body")) == [Hit("vandal", 40, "body")]
