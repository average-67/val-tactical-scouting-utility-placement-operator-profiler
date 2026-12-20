import json
from typing import TYPE_CHECKING

from val_scout.core.counters import MIN_ROUNDS
from val_scout.dao.app_schema import ANSWER_KEY
from val_scout.export.leak.payload import Finding, Known, payload, text_verdict
from val_scout.export.near import NEAR_MIN_CASTS
from val_scout.schemas.enums import Feature

if TYPE_CHECKING:
    from collections.abc import Iterator

    from val_scout.dao.app import Row

VETO_KEYS = {"maps", "board", "after", "usual", "pool"}  # shares only, never one order


def scan_answers(found: list[Row], known: Known) -> Iterator[Finding]:
    for r in ({**r, "payload": json.loads(r["payload"])} for r in found):
        # the row's key names the place unless the key itself leaks
        leaks = any(text_verdict(r[k], known) for k in ANSWER_KEY if r[k])
        at = "answers" if leaks else "/".join(r[k] for k in ANSWER_KEY)
        yield from payload("answers", at, r["payload"], known)
        if r["feature"] not in (Feature.filters, Feature.accuracy):
            yield from (Finding("answers", at, rule) for rule in _answer(r))


# the statistical floors the stored answers hold; a count under one is a bug in the builder
def _answer(r: dict) -> Iterator[str]:
    feature, body = r["feature"], r["payload"]
    if feature in {"matchup", "counters"}:
        found = body["counters"]
        if any(c["hit"]["total"] < MIN_ROUNDS for c in found):
            yield "thin_counter"
        if any(n["count"]["count"] < NEAR_MIN_CASTS for c in found for n in c["clear_with"]):
            yield "thin_near"
    if feature == "veto" and set(body) - VETO_KEYS:
        yield "veto_sequence"
