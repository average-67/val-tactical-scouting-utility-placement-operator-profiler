from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import and_, func, select

from val_scout.core.agents.abilities import names_of
from val_scout.core.rules import (
    DUEL_FLASH_SECONDS,
    EARLY_CAST_SECONDS,
    ROUND_SECONDS,
    TRADE_WINDOW,
)
from val_scout.dao import tables as t
from val_scout.dao.reads.games import series_games
from val_scout.dao.store import kept

if TYPE_CHECKING:
    from val_scout.dao.store import Store

type Pair = tuple[int, str]

OTHER_SIDE = {"attacker": "defender", "defender": "attacker"}


class RoundFact(NamedTuple):
    game: int
    round: int
    team: str
    side: str
    won: bool
    loadout: int | None
    credits: int | None
    buy: str | None
    weapons: list[str]
    opening_at: float | None
    opening_won: bool | None
    opening_killer: int | None
    opening_victim: int | None
    planted_at: float | None
    attackers_alive: int | None
    attackers_far: int | None


@kept
def round_facts(store: Store) -> dict[Pair, dict[int, RoundFact]]:
    c = t.round_facts.c
    query = select(*(c[name] for name in RoundFact._fields)).order_by(c.game, c.team, c.round)
    found: dict[Pair, dict[int, RoundFact]] = defaultdict(dict)
    for row in store.rows(query):
        found[row.game, row.team][row.round] = RoundFact(*row)
    return dict(found)


class RoundResult(NamedTuple):
    round: int
    side: str
    won: bool
    win_type: str | None


@kept
def round_results(store: Store) -> dict[Pair, list[RoundResult]]:
    c = t.rounds.c
    query = select(c.game, c.team, *(c[name] for name in RoundResult._fields))
    found: dict[Pair, list[RoundResult]] = defaultdict(list)
    for game, team, *row in store.rows(
        query.where(store.in_scope(t.rounds)).order_by(c.game, c.team, c.round)
    ):
        found[game, team].append(RoundResult(*row))
    return dict(found)


@kept
def deaths(store: Store) -> dict[Pair, dict[str, tuple[int, int]]]:
    death, revenge = t.kills.alias("death"), t.kills.alias("revenge")
    d, v = death.c, revenge.c
    traded = and_(
        v.game == d.game,
        v.round == d.round,
        v.victim == d.killer,
        v.killer_team == d.victim_team,
        v.t.between(d.t, d.t + TRADE_WINDOW),
    )
    each = func.count(d.event_number.distinct())
    query = (
        select(d.game, d.victim_team, d.killer_side, each.filter(v.game.is_not(None)), each)
        .join_from(death, revenge, traded, isouter=True)
        .group_by(d.game, d.victim_team, d.killer_side)
    )
    found: dict[Pair, dict[str, tuple[int, int]]] = defaultdict(dict)
    for game, team, side, count, total in store.rows(query):
        found[game, team][OTHER_SIDE[side]] = (count, total)
    return dict(found)


@kept
def early_casts(store: Store) -> dict[Pair, dict[str, tuple[int, int]]]:
    c = t.casts.c
    query = (
        select(c.game, c.team, c.side, func.count().filter(c.t < EARLY_CAST_SECONDS), func.count())
        .where(c.t.between(0, ROUND_SECONDS))
        .group_by(c.game, c.team, c.side)
    )
    found: dict[Pair, dict[str, tuple[int, int]]] = defaultdict(dict)
    for game, team, side, count, total in store.rows(query):
        found[game, team][side] = (count, total)
    return dict(found)


@kept
def flashes(store: Store) -> dict[tuple[int, int, str], list[tuple[int, float]]]:
    c, facts = t.casts.c, round_facts(store)
    query = select(c.game, c.round, c.team, c.player, c.t).where(
        c.ability.in_(names_of("flash")), c.slot.not_in(["passive", "ultimate"])
    )
    found: dict[tuple[int, int, str], list[tuple[int, float]]] = defaultdict(list)
    for game, number, team, player, at in store.rows(query):
        first = facts[game, team][number].opening_at
        if first is not None and first - DUEL_FLASH_SECONDS <= at <= first:
            found[game, number, team].append((player, at))
    return dict(found)


@kept
def veto_steps(store: Store) -> dict[int, list[tuple[str | None, str, str]]]:
    c = t.vetoes.c
    found: dict[int, list[tuple[str | None, str, str]]] = defaultdict(list)
    for series, team, action, name in store.rows(
        select(c.series, c.team, c.action, c.map).order_by(c.series, c.step)
    ):
        if series in series_games(store):
            found[series].append((team, action, name))
    return dict(found)
