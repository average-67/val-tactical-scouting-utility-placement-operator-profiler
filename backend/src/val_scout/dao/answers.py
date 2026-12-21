import json
from typing import TYPE_CHECKING, Any, NamedTuple, Self

from sqlalchemy import LargeBinary, select, type_coerce

from val_scout.core.errors import NotFound
from val_scout.dao.app_schema import ANSWER_KEY, answers, manifest, unpack
from val_scout.schemas.enums import ErrorCode, Feature, Weapon, weapon_feature

if TYPE_CHECKING:
    from collections.abc import Callable, Collection, Iterable, Mapping

    from sqlalchemy import Engine

KEY = ANSWER_KEY[1:]  # what a feature's answer is looked up by

type Read = Callable[[Feature, str | None], object]  # one answer of a page, by feature and map


# What one stored answer is looked up by, in the order of `ANSWER_KEY`; "" is a part that does not
# apply (no map, no opponent). Build it with `of` or `of_row`: positional parts are easy to swap.
class AnswerKey(NamedTuple):
    feature: str
    team: str = ""
    window: str = ""
    opponent: str = ""
    map: str = ""

    @classmethod
    def of(cls, feature: str, **part: str | None) -> Self:
        if extra := set(part) - set(KEY):
            msg = f"not an answer key: {sorted(extra)}"
            raise TypeError(msg)
        return cls(feature, *(part.get(k) or "" for k in KEY))

    @classmethod
    def of_row(cls, row: Mapping[str, Any]) -> Self:
        return cls(*(row.get(k, "") for k in cls._fields))

    def cuts(self) -> dict[str, str]:
        return self._asdict()

    # the cut a 404 names, so the client can offer to remove it
    def cut(self) -> dict[str, str]:
        return {k: v for k in ("map", "opponent") if (v := getattr(self, k))}


# the answers of one page, read at once; one may be missing (no veto without a vetoed series)
class Page:
    def __init__(
        self,
        snapshot: AnswerSnapshot,
        team: str,
        window: str,
        wanted: frozenset[str] | None = None,
    ) -> None:
        self.snapshot, self.team, self.window, self.wanted = snapshot, team, window, wanted

    def get(self, feature: Feature, map: str | None = None) -> object:  # noqa: A002
        if self.wanted is not None and feature not in self.wanted:
            # it would read as missing: add it to the page's READS
            msg = f"{feature} is not read for this page"
            raise ValueError(msg)
        return self.snapshot.get(feature, team=self.team, window=self.window, map=map)


# Stored answers of some features read once, for a caller that looks up thousands of keys: the
# same lookup as `AnswerDao.get`, without a connection per key.
# With `decode`, the answers are kept packed and each is decoded when it is read.
class AnswerSnapshot:
    def __init__(
        self,
        found: dict[tuple[str, ...], object],
        decode: Callable[[Any], object] | None = None,
    ) -> None:
        self.found, self.decode = found, decode

    def get(self, feature: str, **key: str | None) -> object:
        found = self.found.get(AnswerKey.of(feature, **key))
        return found if found is None or self.decode is None else self.decode(found)

    def page(self, team: str, window: str, wanted: Iterable[str] | None = None) -> Page:
        return Page(self, team, window, None if wanted is None else frozenset(wanted))


UNRECORDED_FEATURES = frozenset({Feature.veto, Feature.replay, Feature.review})


# the features built from round detail (casts, loadouts, positions), which result-only games lack
DETAIL_FEATURES = frozenset(
    {Feature.maps_utility, Feature.maps_fights, Feature.spots}
    | {weapon_feature(f, w) for f in (Feature.operator, Feature.operator_timing) for w in Weapon}
)


class AnswerDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def get(self, feature: str, **key: str | None) -> object:
        return self.fetch(AnswerKey.of(feature, **key))

    def fetch(self, key: AnswerKey) -> object:
        where = [answers.c[k] == v for k, v in key.cuts().items()]
        with self.engine.connect() as db:
            return db.execute(select(answers.c.payload).where(*where)).scalar_one_or_none()

    # the stored answer, or a 404 that tells "not recorded" from "none"; it names the
    # cut that emptied it (and the weapon, unless it is the Operator)
    def read(self, key: AnswerKey, *, weapon: Weapon | None = None) -> object:
        found = self.fetch(key)
        if found is None:
            named = key.cut()
            if weapon is not None and weapon != Weapon.operator:
                named["weapon"] = weapon
            if self._recorded_nothing(key):
                raise NotFound(
                    ErrorCode.not_recorded,
                    team=key.team,
                    window=key.window,
                    feature=key.feature,
                    **{k: v for k, v in named.items() if k != "map"},
                )
            if self._no_detail(key):
                raise NotFound(
                    ErrorCode.no_round_detail,
                    team=key.team,
                    window=key.window,
                    feature=key.feature,
                    **named,
                )
            raise NotFound(ErrorCode.no_games_in_window, team=key.team, window=key.window, **named)
        return found

    # the team has games here (its overview is stored) but none with round detail: its Operator
    # rounds, which every detail game gives, are missing for the whole window
    def _no_detail(self, key: AnswerKey) -> bool:
        if key.feature not in DETAIL_FEATURES:
            return False
        part = {"team": key.team, "window": key.window, "opponent": key.opponent}
        games = self.fetch(AnswerKey.of(Feature.overview, **part))
        return games is not None and self.fetch(AnswerKey.of(Feature.operator, **part)) is None

    # the team has games here (its overview is stored) but the data never recorded this feature;
    # only features whose data GRID records for few series qualify, other answers are absent
    # legitimately (a weapon never held)
    def _recorded_nothing(self, key: AnswerKey) -> bool:
        if key.map or key.feature not in UNRECORDED_FEATURES:
            return False
        has = AnswerKey.of(
            Feature.overview, team=key.team, window=key.window, opponent=key.opponent
        )
        return self.fetch(has) is not None

    def page(self, features: Iterable[str], team: str, window: str) -> Page:
        wanted = frozenset(features)
        return self.of_team(wanted, team, window).page(team, window, wanted)

    # `packed`: each answer stays compressed until it is read (the claim check reads some of
    # millions)
    def snapshot(self, features: Iterable[str], *, packed: bool = False) -> AnswerSnapshot:
        c = answers.c
        payload = type_coerce(c.payload, LargeBinary) if packed else c.payload
        query = select(c.feature, *(c[k] for k in KEY), payload).where(c.feature.in_(features))
        with self.engine.connect() as db:
            found: dict[tuple[str, ...], object] = {(f, *k): p for f, *k, p in db.execute(query)}
        return AnswerSnapshot(found, (lambda p: json.loads(unpack(p))) if packed else None)

    # the answers of some features for one team and window, without an opponent, in one query: a
    # page composed from many answers reads them at once
    def of_team(self, features: Iterable[str], team: str, window: str) -> AnswerSnapshot:
        c = answers.c
        # packed: a page reads only some of them (the sheet, the spots of its pool's maps)
        packed = type_coerce(c.payload, LargeBinary)
        query = select(c.feature, *(c[k] for k in KEY), packed).where(
            c.feature.in_(features), c.team == team, c.window == window, c.opponent == ""
        )
        with self.engine.connect() as db:
            found: dict[tuple[str, ...], object] = {(f, *k): p for f, *k, p in db.execute(query)}
        return AnswerSnapshot(found, lambda p: json.loads(unpack(p)))

    def of(
        self, feature: str, teams: Collection[str] | None = None
    ) -> list[tuple[str, str, str, object]]:
        c = answers.c
        query = (
            select(c.team, c.window, c.opponent, c.payload)
            .where(c.feature == feature, c.map == "")
            .order_by(c.team, c.window, c.opponent)
        )
        if teams is not None:
            query = query.where(c.team.in_(sorted(teams)))
        with self.engine.connect() as db:
            return [(t, w, o, p) for t, w, o, p in db.execute(query)]

    def manifest(self, key: str) -> object:
        query = select(manifest.c.value).where(manifest.c.key == key)
        with self.engine.connect() as db:
            return db.execute(query).scalar_one_or_none()
