import re
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Self

import pytest

from val_scout.core.settings import Settings
from val_scout.openaccess.client import (
    CENTRAL,
    STATE,
    THROTTLE_WAIT_S,
    Client,
    OpenAccessError,
    Schema,
)
from val_scout.openaccess.sync import (
    MINIMAL,
    SERIES_GAP_S,
    Lister,
    StateFields,
    Store,
    _paced,
    due,
    starter_teams,
    status,
    sync,
)

if TYPE_CHECKING:
    from pathlib import Path


def _t(kind: str, name: str | None = None, of: dict | None = None) -> dict:
    return {"kind": kind, "name": name, "ofType": of}


def _f(name: str, t: dict, *, required_arg: bool = False) -> dict:
    return {
        "name": name,
        "args": [{"type": {"kind": "NON_NULL"}}] if required_arg else [],
        "type": t,
    }


STR = _t("SCALAR", "String")
CENTRAL_SCHEMA = {
    "__schema": {
        "queryType": {"name": "Query"},
        "types": [
            {"name": "Query", "kind": "OBJECT", "fields": [_f("allSeries", _t("OBJECT", "Conn"))]},
            {
                "name": "Conn",
                "kind": "OBJECT",
                "fields": [_f("edges", _t("LIST", None, _t("OBJECT", "Edge")))],
            },
            {"name": "Edge", "kind": "OBJECT", "fields": [_f("node", _t("OBJECT", "Series"))]},
            {
                "name": "Series",
                "kind": "OBJECT",
                "fields": [
                    _f("id", _t("NON_NULL", None, _t("SCALAR", "ID"))),
                    _f("startTimeScheduled", STR),
                    _f("private", STR),  # the fake API refuses it
                ],
            },
            {"name": "String", "kind": "SCALAR", "fields": None},
            {"name": "ID", "kind": "SCALAR", "fields": None},
        ],
    }
}
STATE_SCHEMA = {
    "__schema": {
        "queryType": {"name": "Query"},
        "types": [
            {
                "name": "Query",
                "kind": "OBJECT",
                "fields": [_f("seriesState", _t("OBJECT", "SeriesState"), required_arg=True)],
            },
            {
                "name": "SeriesState",
                "kind": "OBJECT",
                "fields": [
                    _f("id", STR),
                    _f("finished", _t("SCALAR", "Boolean")),
                    _f("games", _t("LIST", None, _t("INTERFACE", "Game"))),
                    _f("byName", STR, required_arg=True),
                ],
            },
            {
                "name": "Game",
                "kind": "INTERFACE",
                "fields": [_f("id", STR), _f("next", _t("INTERFACE", "Game"))],
                "possibleTypes": [{"name": "GameLol"}, {"name": "GameValorant"}],
            },
            {"name": "GameLol", "kind": "OBJECT", "fields": [_f("id", STR), _f("dragons", STR)]},
            {"name": "GameValorant", "kind": "OBJECT", "fields": [_f("spike", STR)]},
            {"name": "String", "kind": "SCALAR", "fields": None},
            {"name": "Boolean", "kind": "SCALAR", "fields": None},
        ],
    }
}
NOW = datetime(2026, 12, 18, tzinfo=UTC)


@pytest.fixture(autouse=True)
def _no_pacing(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("val_scout.openaccess.sync.time.sleep", lambda _: None)


class FakeClient(Client):
    def __init__(self, series: list[dict], finished: set[str]) -> None:
        super().__init__("test-key")
        self.series, self.done, self.asked = series, finished, []

    def schema(self, url: str) -> dict:
        return CENTRAL_SCHEMA if url == CENTRAL else STATE_SCHEMA

    def ask(self, url: str, text: str) -> dict:
        if "private" in text:
            return {"errors": [{"extensions": {"errorType": "PERMISSION_DENIED"}}], "data": None}
        if "titles" in text:
            return {"data": {"titles": [{"id": "3", "nameShortened": "val"}]}}
        if url == CENTRAL:
            edges = [{"node": n} for n in self.series]
            return {
                "data": {
                    "allSeries": {
                        "totalCount": len(edges),
                        "pageInfo": {"hasNextPage": False, "endCursor": None},
                        "edges": edges,
                    }
                }
            }
        sid = text.split('"')[1]
        if "{ version }" in text:
            return {"data": {"seriesState": {"version": "3.40"}}}
        self.asked.append(sid)
        return {"data": {"seriesState": {"id": sid, "finished": sid in self.done}}}


def _node(sid: str, days_ago: int) -> dict:
    return {"id": sid, "startTimeScheduled": (NOW - timedelta(days=days_ago)).isoformat()}


def test_selection_skips_required_arguments_and_stops_at_depth() -> None:
    schema = Schema.of(STATE_SCHEMA)
    text = schema.selection("SeriesState", depth=3)
    assert "byName" not in text
    assert "... on GameLol { id dragons }" in text
    assert text.count("next") == 1  # the recursive field stops at the depth
    assert schema.child("seriesState") == "SeriesState"
    val = Schema.of(STATE_SCHEMA, "val").selection("SeriesState")
    assert "GameValorant" in val
    assert "GameLol" not in val


def test_sync_fetches_new_and_recent_unfinished_series_only(tmp_path: Path) -> None:
    store = Store(tmp_path / "val", "val")
    series = [_node("1", 400), _node("2", 5), _node("3", 200), _node("4", -3)]  # 4 is upcoming
    client = FakeClient(series, finished={"1"})
    counts = sync(client, store, now=NOW)
    assert sorted(client.asked) == ["1", "2", "2", "3"]  # 2 also served to find the fields
    assert counts == {"listed": 4, "finished": 1, "unfinished": 2}
    assert (
        "private" not in next((tmp_path / "val" / "schema").glob("central.*.selection")).read_text()
    )
    # rerun: 1 is finished, 3 is old and unfinished (cancelled), 2 is recent and unfinished
    assert due(store.catalog(), store, NOW) == ["2"]
    assert status(store)["states"] == 3


def test_only_series_of_the_starter_teams_are_fetched(tmp_path: Path) -> None:
    (tmp_path / "meta").mkdir()
    (tmp_path / "meta/games.csv").write_text("title,team1_id,team2_id\nval,7,8\nother,9,9\n")
    teams = starter_teams(tmp_path, "val")
    assert teams == {"7", "8"}
    series = [
        _node(sid, 40) | {"teams": [{"baseInfo": {"id": t}} for t in ids]}
        for sid, ids in {"ours": ("5", "7"), "others": ("5", "9"), "new": ("5", "6")}.items()
    ]
    series.append(_node("closed", 40))  # no teams open to this key
    store = Store(tmp_path / "x", "val", teams)
    sync(FakeClient(series, finished={"ours"}), store, now=NOW)
    assert store.stored() == {"ours"}
    assert len(store.catalog()) == 4
    # 5 met a starter team 40 days ago, so its other series is wanted too
    near = Store(store.root, "val", teams, NOW - timedelta(days=60))
    assert due(store.catalog(), near, NOW) == ["others", "new"]
    late = Store(store.root, "val", teams, NOW - timedelta(days=30))
    assert due(store.catalog(), late, NOW) == []


def test_missing_key_names_the_variable(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("VAL_SCOUT_KEY", raising=False)
    with pytest.raises(OpenAccessError, match="VAL_SCOUT_KEY"):
        Client.from_settings("val", Settings.from_env())


def test_the_key_stays_out_of_the_repr() -> None:
    assert "secret" not in repr(Client("secret"))


def test_a_rate_limit_answer_waits_and_retries(monkeypatch: pytest.MonkeyPatch) -> None:
    answers = iter(
        [
            {"errors": [{"message": "You have exceeded your rate limit"}], "data": None},
            {"data": {"titles": []}},
        ]
    )
    waits: list[float] = []
    monkeypatch.setattr("val_scout.openaccess.client.time.sleep", waits.append)

    class Reply:
        def __enter__(self) -> Self:
            return self

        def __exit__(self, *_: object) -> None:
            return None

    monkeypatch.setattr(
        "val_scout.openaccess.client.urllib.request.urlopen", lambda *_, **__: Reply()
    )
    monkeypatch.setattr("val_scout.openaccess.client.json.load", lambda _: next(answers))
    assert Client("k").ask(CENTRAL, "query { titles { id } }") == {"data": {"titles": []}}
    assert THROTTLE_WAIT_S in waits


class PagedClient(Client):
    """Central Data with cursors, where series `x` may be listed with MINIMAL fields only."""

    def __init__(self, ids: list[str], closed_field: str | None = None) -> None:
        super().__init__("test-key")
        self.ids, self.closed_field = ids, closed_field

    def ask(self, url: str, text: str) -> dict:
        assert url == CENTRAL
        first = int(re.findall(r"first: (\d+)", text)[0])
        after = re.search(r'after: "(\d+)"', text)
        start = int(after[1]) + 1 if after else 0
        chunk = self.ids[start : start + first]
        refused = self.closed_field in text if self.closed_field else MINIMAL not in text
        if "x" in chunk and refused:
            msg = "forbidden"
            raise OpenAccessError(msg, denied=True)
        end = start + len(chunk) - 1
        return {
            "data": {
                "allSeries": {
                    "totalCount": len(self.ids),
                    "pageInfo": {"hasNextPage": end < len(self.ids) - 1, "endCursor": str(end)},
                    "edges": [{"node": {"id": i}} for i in chunk],
                }
            }
        }


def test_a_closed_series_keeps_its_place_and_the_rest_are_listed() -> None:
    ids = [str(i) for i in range(120)]
    ids[77] = "x"
    nodes = [n for page in Lister(PagedClient(ids), "id name", "3", None).pages() for n in page]
    assert [n["id"] for n in nodes] == ids
    assert [n["id"] for n in nodes if n.get("closed")] == ["x"]


def test_the_list_can_be_limited_to_some_teams() -> None:
    asked = []

    class Grid(Client):
        def ask(self, url: str, text: str) -> dict:
            assert url == CENTRAL
            asked.append(text)
            page = {"edges": [], "pageInfo": {"hasNextPage": False, "endCursor": None}}
            return {"data": {"allSeries": page}}

    since = ("updatedAt", datetime(2026, 12, 1, tzinfo=UTC))
    list(Lister(Grid("k"), "id", "3", since, teams=frozenset({"9", "8"})).pages())
    list(Lister(Grid("k"), "id", "3", since).pages())
    assert 'updatedAt: {gte: "2026-12-01' in asked[0]
    assert 'teamIds: {in: ["8", "9"]}' in asked[0]
    assert "teamIds" not in asked[1]


def test_a_field_closed_on_one_series_is_dropped_and_the_series_kept() -> None:
    ids = [str(i) for i in range(60)]
    ids[30] = "x"
    lister = Lister(PagedClient(ids, closed_field="name"), "id name", "3", None, lambda _: "id")
    nodes = [n for page in lister.pages() for n in page]
    assert [n["id"] for n in nodes] == ids
    assert not any(n.get("closed") for n in nodes)
    assert lister.fields == "id"


class VersionedClient(FakeClient):
    """Series `old` is on a data model without `finished`: asking for it rejects the query."""

    def ask(self, url: str, text: str) -> dict:
        if url != CENTRAL and '"old"' in text:
            if "{ version }" in text:
                return {"data": {"seriesState": {"version": "1.9"}}}
            if "finished" in text:
                msg = "Requested field is only available until version 1.9"
                raise OpenAccessError(msg, rejected=True)
        return super().ask(url, text)


def test_a_series_on_another_data_model_gets_its_own_fields(tmp_path: Path) -> None:
    store = Store(tmp_path / "val", "val")
    client = VersionedClient([_node("old", 300), _node("new", 5)], finished=set())
    counts = sync(client, store, now=NOW)
    assert counts["failed"] == 0
    assert store.state("old") is not None
    assert {p.name.split(".")[0] for p in (tmp_path / "val" / "schema").glob("*.selection")} == {
        "central",
        "state-v1",
        "state-v3",
    }


def test_an_older_series_does_not_narrow_the_fields_of_later_ones(tmp_path: Path) -> None:
    class Recording(VersionedClient):
        def __init__(self, series: list[dict], finished: set[str]) -> None:
            super().__init__(series, finished)
            self.mid = ""

        def ask(self, url: str, text: str) -> dict:
            out = super().ask(url, text)
            if url == STATE and '"mid"' in text and "{ version }" not in text:
                self.mid = text
            return out

    client = Recording([_node("old", 300), _node("mid", 100), _node("new", 5)], finished=set())
    sync(client, Store(tmp_path / "val", "val"), now=NOW)
    assert "finished" in client.mid


def test_a_newest_series_without_a_version_does_not_end_the_sync(tmp_path: Path) -> None:
    class NoNewest(FakeClient):
        def ask(self, url: str, text: str) -> dict:
            return {"data": {}} if url != CENTRAL and '"new"' in text else super().ask(url, text)

    store = Store(tmp_path / "val", "val")
    counts = sync(NoNewest([_node("old", 300), _node("new", 5)], finished=set()), store, now=NOW)
    assert store.state("old") is not None
    assert counts["unfinished"] >= 1


def test_a_series_without_a_state_has_no_version(tmp_path: Path) -> None:
    class Empty(FakeClient):
        def ask(self, url: str, text: str) -> dict:
            return {"data": {}} if url != CENTRAL else super().ask(url, text)

    fields = StateFields(
        Empty([], set()), Store(tmp_path, "val"), STATE_SCHEMA, Schema.of(STATE_SCHEMA), []
    )
    assert fields.version("9") is None
    with pytest.raises(OpenAccessError, match="no state version"):
        fields.of("9")


def test_a_field_the_data_model_lacks_costs_one_check_not_one_per_child() -> None:
    class NoGames(FakeClient):
        def __init__(self) -> None:
            super().__init__([], set())
            self.refused = 0

        def ask(self, url: str, text: str) -> dict:
            assert url == STATE
            if "games" in text:
                self.refused += 1
                msg = "Requested field is only available from version 3.48"
                raise OpenAccessError(msg, rejected=True)
            return {"data": {"seriesState": {"id": "1"}}}

    client = NoGames()
    schema = Schema.of(STATE_SCHEMA, "val")
    kept = client.allowed(STATE, lambda s: f"{{ seriesState {{ {s} }} }}", schema, "SeriesState")
    assert kept == "id finished"
    assert client.refused == 3  # the whole, `games { ... }`, `games { __typename }`


def test_probe_series_are_paced_to_grids_per_series_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    waits: list[float] = []
    monkeypatch.setattr("val_scout.openaccess.sync.time.sleep", waits.append)
    probes = _paced(["a"])
    assert [next(probes), next(probes)] == ["a", "a"]
    assert waits[-1] > SERIES_GAP_S - 1
