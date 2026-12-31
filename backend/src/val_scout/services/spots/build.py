import statistics
from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.agents.abilities import CLASSES
from val_scout.core.map.callouts import near
from val_scout.core.map.floor import GRID
from val_scout.core.map.minimaps import MINIMAPS, cell_of, frame_image
from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.order import ranked
from val_scout.dao.reads.games import games_of
from val_scout.dao.reads.rounds import round_facts
from val_scout.schemas.enums import BuyKind, Side
from val_scout.schemas.map.maps import Frame
from val_scout.schemas.map.spots import AbilityRow, Spot, SpotsOut
from val_scout.services.matches.history import newest_refs
from val_scout.services.matches.slices import detail_games, lineup
from val_scout.services.spots.aim import aim_line
from val_scout.services.spots.find import SIDES, casts_in, league, side_spots
from val_scout.services.spots.review import check, concentration

if TYPE_CHECKING:
    from collections.abc import Mapping

    from val_scout.core.map.points import Point
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Slice
    from val_scout.services.spots.cluster import Cast
    from val_scout.services.spots.find import Found, League

type Located = tuple[Spot, Point]
type Names = Mapping[int, str]

TOP_PLAYERS = 3
GAMES_SHOWN = 20


def _by_buy(store: Store, s: Slice, found: Found) -> dict[BuyKind, Share]:
    facts = round_facts(store)
    side_buys = Counter(
        r.buy
        for g in detail_games(store, s)
        for r in facts.get((g.game, s.team), {}).values()
        if r.side == found.side
    )
    buys = Counter(facts[game, s.team][number].buy for game, number, _ in found.hits)
    return {b: Share(count=buys[b], total=side_buys[b]) for b in BuyKind}


def _spot(store: Store, s: Slice, found: Found, league: League, names: Names) -> Spot | None:
    map_name, cell = s.map or "", cell_of(s.map or "", found.x, found.y)
    if cell is None:
        return None
    met = {g.game for g in games_of(store)[s.team]}
    players = Counter(names[c.player] for c in found.casts if c.player in names)
    return Spot(
        cell=cell,
        callout=near(map_name, cell),
        side=Side(found.side),
        ability=found.ability,
        agent=found.agent,
        rounds=found.share.rounds,
        league=found.league,
        maps=found.share.games,
        by_buy=_by_buy(store, s, found),
        early=Share(count=found.early, total=len(found.casts)),
        players=[name for name, _ in ranked(players, TOP_PLAYERS)],
        owner=names.get(found.owner) if found.owner is not None else None,
        median_s=found.median,
        timed=Share(count=len(found.times), total=len(found.casts)),
        concentration=concentration(store, found),
        check=check(store, found),
        games=newest_refs(store, s.team, {game for game, _, _ in found.hits}, GAMES_SHOWN),
        aim=aim_line(store, map_name, found, league, met),
    )


def _ability(store: Store, s: Slice, found: list[Cast], names: Names, of: Share) -> AbilityRow:
    times = [c.t for c in found if c.t >= 0]
    players = Counter(names[c.player] for c in found if c.player in names)
    return AbilityRow(
        ability=found[0].ability,
        agent=found[0].agent or "",
        cls=max(c.cls for c in found),
        uses=Share(count=len(found), total=of.count),
        rounds=Share(count=len({(c.game, c.round) for c in found}), total=of.total),
        buy_phase=Share(count=len(found) - len(times), total=len(found)),
        median_s=statistics.median(times) if times else None,
        timed=Share(count=len(times), total=len(found)),
        top_player=min(players, key=lambda p: (-players[p], p), default=None),
        games=newest_refs(store, s.team, {c.game for c in found}, GAMES_SHOWN),
    )


def _abilities(store: Store, s: Slice, mine: list[Cast], names: Names) -> list[AbilityRow]:
    map_name = s.map or ""
    groups: dict[tuple[str, str], list[Cast]] = defaultdict(list)
    for c in mine:
        groups[c.ability, c.agent or ""].append(c)
    drawn = Counter(c.ability for c in mine if cell_of(map_name, c.x, c.y) is not None)
    rounds = sum(len(round_facts(store)[g.game, s.team]) for g in detail_games(store, s))
    of = Share(count=len(mine), total=rounds)
    rows = [
        _ability(store, s, found, names, of).model_copy(update={"drawn": drawn[ability]})
        for (ability, _), found in groups.items()
    ]
    return sorted(rows, key=lambda a: (CLASSES.index(a.cls), -a.uses.count, a.ability, a.agent))


def _casts(store: Store, s: Slice) -> list[Cast]:
    return [*casts_in(store, s.map or "", detail_games(store, s), s.team)]


def located(store: Store, s: Slice) -> list[Located]:
    def work() -> list[Located]:
        names, mine = lineup(store, s), _casts(store, s)
        games = {g.game for g in detail_games(store, s)}
        met = {g.game for g in games_of(store)[s.team]}
        rest = league(store, s.window, s.map or "")
        return [
            (spot, found.point)
            for side in SIDES
            for found in side_spots(mine, s.team, games, side, rest, met=met)
            if (spot := _spot(store, s, found, rest, names))
        ]

    return store.keep_recent((located, s), work)


def build(store: Store, s: Slice) -> SpotsOut | None:
    mine, map_name = _casts(store, s), s.map or ""
    if not mine:
        return None
    return SpotsOut(
        grid=GRID,
        frame=Frame(image=frame_image(map_name), grid=GRID),
        metre=round(MINIMAPS[map_name].x_mult * 100, 5),
        spots=sorted(
            (spot for spot, _ in located(store, s)),
            key=lambda x: (-x.rounds.count, x.side, x.cell, x.ability, x.agent),
        ),
        abilities=_abilities(store, s, mine, lineup(store, s)),
    )
