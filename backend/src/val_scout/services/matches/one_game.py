from typing import TYPE_CHECKING, Any

from val_scout.core.map.floor import inside
from val_scout.dao.reads import one_round as reads
from val_scout.dao.reads.events import STEP_SECONDS
from val_scout.dao.reads.games import games_of, handles, seats
from val_scout.dao.reads.rounds import round_facts
from val_scout.schemas.enums import BuyKind, RoundWinner, Side, SpikeAct, StepWho
from val_scout.schemas.matches.one_game import (
    Buy,
    OneGameOut,
    OneRoundOut,
    Path,
    RoundBuys,
    RoundCast,
    RoundKill,
    SpikeMoment,
    Step,
)
from val_scout.services.matches.history import series_keys

if TYPE_CHECKING:
    from val_scout.dao.reads.games import Game
    from val_scout.dao.reads.rounds import RoundFact
    from val_scout.dao.store import Store

REPLAY_GRID = 40
KEPT_STEPS = 2


def _spot(u: float, v: float) -> dict[str, float]:
    def middle(at: float) -> float:
        return round((min(int(at * REPLAY_GRID), REPLAY_GRID - 1) + 0.5) / REPLAY_GRID, 4)

    return {"u": middle(u), "v": middle(v)}


def _seen(u: float | None, v: float | None) -> bool:
    return u is not None and v is not None and inside(u, v)


def _find(store: Store, team: str, key: str, number: int) -> Game | None:
    keys = series_keys(store)
    return next(
        (
            g
            for g in games_of(store).get(team, ())
            if g.game_number == number and keys.get(g.series) == key
        ),
        None,
    )


def _buy(r: RoundFact | None) -> Buy:
    if r is None:
        return Buy(kind=None, loadout=None, guns=[])
    return Buy(kind=BuyKind(r.buy) if r.buy else None, loadout=r.loadout, guns=sorted(r.weapons))


def build(store: Store, team: str, key: str, number: int) -> OneGameOut | None:
    g = _find(store, team, key, number)
    if g is None:
        return None
    opponent = g.opponent(team)
    ours, theirs = (round_facts(store).get((g.game, t), {}) for t in (team, opponent))
    return OneGameOut(
        key=key,
        game_number=number,
        opponent=opponent,
        map=g.map,
        detail=g.detail,
        rounds=[
            RoundBuys(number=n, team=_buy(ours.get(n)), opponent=_buy(theirs.get(n)))
            for n in sorted(ours.keys() | theirs.keys())
        ],
    )


class Replay:
    def __init__(self, store: Store, g: Game, team: str, number: int) -> None:
        self.store, self.g, self.team, self.number = store, g, team, number
        self.names = handles(store)
        self.agents = {s.player: s.agent for t in g.teams for s in seats(store)[g.game, t]}

    def who(self, team: str) -> StepWho:
        return StepWho.team if team == self.team else StepWho.opponent

    def path(self, r: dict[str, Any]) -> Path:
        places = zip(r["us"][::KEPT_STEPS], r["vs"][::KEPT_STEPS], strict=True)
        return Path(
            who=self.who(r["team"]),
            name=self.names[r["player"]],
            agent=self.agents.get(r["player"]),
            steps=[
                Step(t=i * KEPT_STEPS * STEP_SECONDS, **_spot(u, v))
                for i, (u, v) in enumerate(places)
                if _seen(u, v)
            ],
        )

    def paths(self) -> list[Path]:
        found = map(self.path, reads.stands_of(self.store, self.g.game, self.number))
        return sorted(found, key=lambda p: (p.who != StepWho.team, p.name.lower()))

    def kills(self) -> list[RoundKill]:
        return [
            RoundKill(
                t=round(r["t"]),
                who=self.who(r["killer_team"]),
                killer=self.names[r["killer"]],
                victim=self.names[r["victim"]],
                weapon=r["weapon"],
                **_spot(r["victim_u"], r["victim_v"]),
            )
            for r in reads.kills_of(self.store, self.g.game, self.number)
            if _seen(r["victim_u"], r["victim_v"])
        ]

    def casts(self) -> list[RoundCast]:
        return [
            RoundCast(
                t=max(0, round(r["t"])),
                who=self.who(r["team"]),
                name=self.names[r["player"]],
                ability=r["ability"],
                **_spot(r["u"], r["v"]),
            )
            for r in reads.casts_of(self.store, self.g.game, self.number)
            if _seen(r["u"], r["v"])
        ]

    def spike(self) -> list[SpikeMoment]:
        return [
            SpikeMoment(
                t=round(r["t"]),
                who=self.who(r["team"]),
                name=self.names.get(r["player"]),
                act=SpikeAct(r["action"]),
                **_spot(r["u"], r["v"]),
            )
            for r in reads.spike_of(self.store, self.g.game, self.number)
            if _seen(r["u"], r["v"])
        ]


def play_back(store: Store, team: str, key: str, number: int, chosen: int) -> OneRoundOut | None:
    g = _find(store, team, key, number)
    fact = round_facts(store).get((g.game, team), {}).get(chosen) if g else None
    if g is None or fact is None:
        return None
    replay = Replay(store, g, team, chosen)
    paths, kills, casts, spike = replay.paths(), replay.kills(), replay.casts(), replay.spike()
    ends = (*(p.steps[-1] for p in paths if p.steps), *kills, *casts, *spike)
    return OneRoundOut(
        key=key,
        game_number=number,
        number=chosen,
        opponent=g.opponent(team),
        map=g.map,
        side=Side(fact.side),
        winner=RoundWinner.team if fact.won else RoundWinner.opponent,
        length_s=max((x.t for x in ends), default=0),
        paths=paths,
        kills=kills,
        casts=casts,
        spike=spike,
        grid=REPLAY_GRID,
    )
