from val_scout.ingest.damage import DamageReader, enemy_amounts
from val_scout.ingest.events import objective_row


def item(key: str, name: str, enemy: int, team: int = 0) -> dict:
    types = [{"type": "enemyDamage", "damageAmount": enemy}]
    if team:
        types.append({"type": "teamDamage", "damageAmount": team})
    return {key: {"name": name}, "damageTypes": types}


def hit(
    sources: list[dict], parts: list[dict], total: int, eid: str = "e1", attacker: str = "p1"
) -> dict:
    return {
        "id": eid,
        "actor": {
            "id": attacker,
            "state": {
                "teamId": "A",
                "game": {"position": {"x": 1, "y": 2}},
                "round": {
                    "damageDealtSources": sources,
                    "damageDealtTargets": parts,
                    "damageDealt": total,
                },
            },
        },
        "target": {"id": "p2", "state": {"teamId": "B", "game": {"position": {"x": 3, "y": 4}}}},
    }


def test_only_enemy_damage_counts() -> None:
    assert enemy_amounts([item("source", "vandal", 40, team=10)], "source") == {"vandal": 40}


def test_each_event_is_the_step_from_the_last_cumulative_value() -> None:
    reader = DamageReader()
    first = reader.read(
        hit([item("source", "vandal", 40)], [item("target", "body", 40)], 40), 1.0, "g", 1
    )
    second = reader.read(
        hit(
            [item("source", "vandal", 190), item("source", "hot-hands", 10)],
            [item("target", "head", 150), item("target", "body", 50)],
            200,
            "e2",
        ),
        2.0,
        "g",
        1,
    )
    assert [(r["damage_source"], r["amount"], r["body_part"]) for r in first] == [
        ("vandal", 40, "body")
    ]
    assert sorted((r["damage_source"], r["amount"], r["body_part"]) for r in second) == [
        ("hot-hands", 10, None),
        ("vandal", 150, None),
    ]
    assert first[0]["ax"] == 1
    assert first[0]["vy"] == 4


def test_an_event_lists_only_the_sources_it_touched() -> None:
    reader = DamageReader()
    reader.read(hit([item("source", "judge", 132)], [], 132), 1.0, "g", 1)
    reader.read(hit([item("source", "unknown", 2)], [], 134, "e2"), 2.0, "g", 1)
    again = reader.read(hit([item("source", "judge", 148)], [], 150, "e3"), 3.0, "g", 1)
    assert [(r["damage_source"], r["amount"]) for r in again] == [("judge", 16)]


def test_a_new_round_starts_from_zero() -> None:
    reader = DamageReader()
    sources = [item("source", "vandal", 40)]
    reader.read(hit(sources, [], 40), 1.0, "g", 1)
    again = reader.read(hit(sources, [], 40, "e2"), 9.0, "g", 2)
    assert again[0]["amount"] == 40


def test_a_reverted_event_restores_the_cumulative_value() -> None:
    reader = DamageReader()
    reader.read(hit([item("source", "vandal", 40)], [], 40), 1.0, "g", 1)
    reader.read(hit([item("source", "vandal", 80)], [], 80, "e2"), 2.0, "g", 1)
    reader.revert("e2")
    again = reader.read(hit([item("source", "vandal", 80)], [], 80, "e3"), 3.0, "g", 1)
    assert again[0]["amount"] == 40


def test_objective_events_become_rows_by_kind() -> None:
    def event(kind: str, target: str) -> dict:
        return {
            "id": "x",
            "type": kind,
            "actor": {
                "id": "p1",
                "state": {"teamId": "A", "game": {"position": {"x": 5, "y": 6}}},
            },
            "target": {"id": target},
        }

    orb = objective_row(event("player-completed-captureUltimateOrb", "o"), 1.0, "g", 2)
    assert orb is not None
    assert (orb[0], orb[1]["x"], orb[1]["round"]) == ("orb_captures", 5, 2)
    defuse = objective_row(event("player-completed-beginDefuseBomb", "b"), 1.0, "g", 2)
    assert defuse is not None
    assert (defuse[0], defuse[1]["step"]) == ("defuses", "start")
    spike = objective_row(event("player-dropped-item", "spike"), 1.0, "g", 2)
    assert spike is not None
    assert (spike[0], spike[1]["action"]) == ("spike_events", "drop")
    assert objective_row(event("player-pickedUp-item", "vandal"), 1.0, "g", 2) is None
