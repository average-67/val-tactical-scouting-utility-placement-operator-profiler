from collections import Counter
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from functools import partial
from itertools import count
from operator import itemgetter
from typing import TYPE_CHECKING, Any, Protocol

from sqlalchemy import text

from val_scout.core.numbers.evidence import Evidence, Share
from val_scout.core.rules import TIME_WINDOWS
from val_scout.dao import tables as t
from val_scout.dao.reads.events import STEP_SECONDS
from val_scout.dao.store import connect
from val_scout.schemas.checks.evaluation import Evaluation, FeatureNote, RepeatNote, VetoHoldoutNote

if TYPE_CHECKING:
    from collections.abc import Mapping, Sequence

    from val_scout.dao.store import Store

type Row = dict[str, Any]
type Who = tuple[str, int]
type Place = tuple[float, float]

START = datetime(2026, 1, 10, tzinfo=UTC)
FIVE = ("jett", "sova", "omen", "killjoy", "raze")
WON = "1111112222221111111"
HALF, REGULATION = 12, 24
PISTOLS = (1, HALF + 1)
STEPS = 100 // STEP_SECONDS + 2
MIDDLE = (0.5, 0.5)
OTHER = {"attacker": "defender", "defender": "attacker"}
LOADOUT = {"pistol": 4_000, "eco": 8_000, "half": 15_000, "full": 22_000}
NO_FACTS = dict.fromkeys(("country", "region", "colour"))


class Open(Protocol):
    def __call__(self, world: World, *, detail_only: bool = False) -> Store: ...


def attacks(number: int) -> int:
    if number > REGULATION:
        return 1 + (number - REGULATION - 1) % 2
    return 1 if number <= HALF else 2


@dataclass
class Side:
    team: str
    agents: Sequence[str | None] = FIVE
    seats: Sequence[int] = (0, 1, 2, 3, 4)
    buys: dict[int, str] = field(default_factory=dict)
    guns: Mapping[tuple[int, int], str | None] = field(default_factory=dict)
    gun: str | None = "vandal"


@dataclass
class World:
    names: dict[str, str] = field(default_factory=dict)
    untracked: set[str] = field(default_factory=set)
    facts: dict[str, Row] = field(default_factory=dict)
    handles: dict[Who, str] = field(default_factory=dict)
    places: dict[Who, Row] = field(default_factory=dict)
    evaluation: Evaluation | None = None
    rows: dict[str, list[Row]] = field(default_factory=dict)
    plants: dict[tuple[int, int], tuple[int | None, int | None]] = field(default_factory=dict)
    _series: dict[str, int] = field(default_factory=dict)
    _agents: dict[tuple[int, int], str | None] = field(default_factory=dict)
    _number: count[int] = field(default_factory=lambda: count(1))

    def add(self, table: str, **row: Any) -> None:
        self.rows.setdefault(table, []).append(row)

    def series(self, name: str) -> int:
        return self._series.setdefault(name, len(self._series) + 1)

    def player(self, who: Who) -> int:
        team, seat = who
        self.names.setdefault(team, team.upper())
        self.handles.setdefault(who, f"{team}-{seat}")
        return (list(self.names).index(team) + 1) * 100 + seat

    def game(
        self,
        one: Side,
        two: Side,
        *,
        won: str = WON,
        map_name: str = "ascent",
        number: int = 1,
        series: str | None = None,
        event: str = "Masters Toronto 2026",
        league: str = "Masters",
        season: int = 2026,
        patch: str | None = "12.01",
        when: datetime | None = None,
        detail: bool = True,
    ) -> int:
        game = len(self.rows.get("games", ())) + 1
        rounds = won.count("1"), won.count("2")
        self.add(
            "games",
            game=game,
            series=self.series(series or f"series of game {game}"),
            game_number=number,
            map=map_name,
            patch=patch,
            started_at=when or START + timedelta(days=game - 1),
            event=event,
            event_key=event.lower().replace(" ", "-"),
            league=league,
            season=season,
            team_1=one.team,
            team_2=two.team,
            rounds_1=rounds[0],
            rounds_2=rounds[1],
            winner=one.team if rounds[0] > rounds[1] else two.team,
            stage="Playoffs",
            best_of=3,
            detail=detail,
        )
        for place, side in enumerate((one, two), 1):
            self._side(game, side, str(place), won, detail=detail)
        return game

    def _side(self, game: int, side: Side, place: str, won: str, *, detail: bool) -> None:
        five = [
            (self.player((side.team, seat)), seat, agent)
            for seat, agent in zip(side.seats, side.agents, strict=True)
        ]
        shared = {"game": game, "team": side.team, "detail": detail}
        for player, _, agent in five:
            self._agents[game, player] = agent
            self.add("rosters", **shared, player=player, agent=agent)
        for number, winner in enumerate(won, 1):
            plays = "attacker" if str(attacks(number)) == place else "defender"
            result = {"round": number, "side": plays, "won": winner == place}
            self.add("rounds", **shared, **result, win_type="elimination")
            if not detail:
                continue
            buy = "pistol" if number in PISTOLS else side.buys.get(number, "full")
            row = {"game": game, "team": side.team} | result
            self.add("round_facts", **row, loadout=LOADOUT[buy], credits=5_000, buy=buy)
            for player, seat, agent in five:
                gun = None if buy == "pistol" else side.guns.get((number, seat), side.gun)
                self.add("loadouts", **row, player=player, agent=agent, weapon=gun)

    def attacker(self, number: int) -> str:
        return self.rows["games"][-1][f"team_{attacks(number)}"]

    def _now(self, game: int | None) -> Row:
        games = self.rows["games"]
        return games[-1 if game is None else game - 1]

    def _plays(self, g: Row, number: int, team: str) -> str:
        return "attacker" if g[f"team_{attacks(number)}"] == team else "defender"

    def kill(
        self,
        number: int,
        at: float,
        killer: Who,
        victim: Who,
        *,
        weapon: str | None = "vandal",
        stood: Place = MIDDLE,
        fell: Place = MIDDLE,
        game: int | None = None,
    ) -> None:
        g = self._now(game)
        self.add(
            "kills",
            game=g["game"],
            map=g["map"],
            round=number,
            t=at,
            event_number=next(self._number),
            killer=self.player(killer),
            killer_team=killer[0],
            killer_side=self._plays(g, number, killer[0]),
            victim=self.player(victim),
            victim_team=victim[0],
            weapon=weapon,
            killer_u=stood[0],
            killer_v=stood[1],
            victim_u=fell[0],
            victim_v=fell[1],
        )

    def cast(
        self,
        number: int,
        at: float,
        who: Who,
        ability: str,
        place: Place = MIDDLE,
        *,
        slot: str = "ability 1",
        view: tuple[float, float, float] = (1.0, 0.0, 0.0),
        game: int | None = None,
    ) -> None:
        g, player = self._now(game), self.player(who)
        self.add(
            "casts",
            game=g["game"],
            map=g["map"],
            round=number,
            t=at,
            event_number=next(self._number),
            team=who[0],
            side=self._plays(g, number, who[0]),
            player=player,
            agent=self._agents[g["game"], player],
            ability=ability,
            slot=slot,
            u=place[0],
            v=place[1],
            view_x=view[0],
            view_y=view[1],
            view_z=view[2],
        )

    def damage(
        self,
        number: int,
        who: Who,
        victim: Who,
        *,
        amount: int = 40,
        part: str = "body",
        ability: str | None = None,
        place: Place = MIDDLE,
        game: int | None = None,
    ) -> None:
        g = self._now(game)
        self.add(
            "damage",
            game=g["game"],
            map=g["map"],
            round=number,
            attacker=self.player(who),
            attacker_team=who[0],
            attacker_side=self._plays(g, number, who[0]),
            victim=self.player(victim),
            victim_team=victim[0],
            ability=ability,
            amount=amount,
            body_part=part,
            victim_u=place[0],
            victim_v=place[1],
        )

    def spike(
        self,
        number: int,
        at: float,
        who: Who,
        place: Place = MIDDLE,
        *,
        action: str = "planted",
        alive: int | None = 5,
        far: int | None = 0,
        game: int | None = None,
    ) -> None:
        g = self._now(game)
        self.add(
            "spike",
            game=g["game"],
            round=number,
            t=at,
            player=self.player(who),
            team=who[0],
            action=action,
            u=place[0],
            v=place[1],
        )
        if action == "planted":
            self.plants[g["game"], number] = alive, far

    def stand(
        self,
        number: int,
        who: Who,
        place: Place = MIDDLE,
        *,
        weapon: str | None = "vandal",
        until: int | None = None,
        game: int | None = None,
    ) -> None:
        g = self._now(game)
        steps = STEPS if until is None else until // STEP_SECONDS + 2
        self.add(
            "stands",
            game=g["game"],
            map=g["map"],
            round=number,
            team=who[0],
            side=self._plays(g, number, who[0]),
            player=self.player(who),
            weapon=weapon,
            us=[place[0]] * steps,
            vs=[place[1]] * steps,
        )

    def veto(self, series: str, *steps: tuple[str, str | None, str]) -> None:
        for step, (action, team, map_name) in enumerate(steps, 1):
            who = {"action": action, "team": team, "map": map_name}
            self.add("vetoes", series=self.series(series), step=step, **who)

    def _round_facts(self) -> list[Row]:
        guns: dict[tuple[int, int, str], set[str]] = {}
        for r in self.rows.get("loadouts", ()):
            found = guns.setdefault((r["game"], r["round"], r["team"]), set())
            found.update({r["weapon"]} - {None})
        openings: dict[tuple[int, int], Row] = {}
        for k in sorted(self.rows.get("kills", ()), key=itemgetter("t")):
            if k["t"] >= 0 and k["killer_team"] != k["victim_team"]:
                openings.setdefault((k["game"], k["round"]), k)
        planted = {
            (s["game"], s["round"]): s["t"]
            for s in self.rows.get("spike", ())
            if s["action"] == "planted"
        }
        rows = []
        for r in self.rows.get("round_facts", ()):
            at = r["game"], r["round"]
            alive, far = self.plants.get(at, (None, None))
            first = openings.get(at)
            rows.append(
                r
                | {
                    "weapons": sorted(guns[*at, r["team"]]),
                    "opening_at": first and first["t"],
                    "opening_won": first and first["killer_team"] == r["team"],
                    "opening_killer": first and first["killer"],
                    "opening_victim": first and first["victim"],
                    "planted_at": planted.get(at),
                    "attackers_alive": alive,
                    "attackers_far": far,
                }
            )
        return rows

    def _rosters(self) -> list[Row]:
        made, lost = Counter[tuple[int, int]](), Counter[tuple[int, int]]()
        for k in self.rows.get("kills", ()):
            if k["killer_team"] != k["victim_team"]:
                made[k["game"], k["killer"]] += 1
            lost[k["game"], k["victim"]] += 1
        return [
            {"kills": made[seat], "deaths": lost[seat], "assists": 0, "orbs": 0} | r
            for r in self.rows.get("rosters", ())
            for seat in [(r["game"], r["player"])]
        ]

    def _round_counts(self) -> list[Row]:
        made, lost = Counter[tuple[int, int, int]](), set[tuple[int, int, int]]()
        for k in self.rows.get("kills", ()):
            made[k["game"], k["round"], k["killer"]] += k["killer_team"] != k["victim_team"]
            lost.add((k["game"], k["round"], k["victim"]))
        acts = Counter((s["game"], s["player"], s["action"]) for s in self.rows.get("spike", ()))
        sides: dict[tuple[int, str], list[tuple[int, str]]] = {}
        for r in self.rows.get("rounds", ()):
            sides.setdefault((r["game"], r["team"]), []).append((r["round"], r["side"]))
        rows = []
        for seat in self.rows.get("rosters", ()):
            game, player = seat["game"], seat["player"]
            played = sides[game, seat["team"]]
            multi = Counter(min(made[game, number, player], 5) for number, _ in played)
            on_attack = sum(side == "attacker" for _, side in played)
            rows.append(
                {name: seat[name] for name in ("game", "team", "player", "detail")}
                | {
                    "attack_rounds": on_attack,
                    "defense_rounds": len(played) - on_attack,
                    "survived": sum((game, number, player) not in lost for number, _ in played),
                    "plants": acts[game, player, "planted"],
                    "defuses": acts[game, player, "defused"],
                }
                | {f"kills_{n}": multi[n] for n in (2, 3, 4, 5)}
            )
        return rows

    def _weapon_kills(self) -> list[Row]:
        made = Counter(
            (k["game"], k["killer_team"], k["killer"], k["weapon"])
            for k in self.rows.get("kills", ())
            if k["killer_team"] != k["victim_team"] and k["weapon"]
        )
        names = ("game", "team", "player", "weapon")
        return [
            dict(zip(names, key, strict=True)) | {"kills": n, "detail": True}
            for key, n in made.items()
        ]

    def _tables(self) -> dict[str, list[Row]]:
        return self.rows | {
            "round_facts": self._round_facts(),
            "rosters": self._rosters(),
            "round_counts": self._round_counts(),
            "weapon_kills": self.rows.get("weapon_kills", []) + self._weapon_kills(),
            "loadouts": [
                {"sidearm": "classic", "used_ultimate": False, "gun_from": "bought"} | r
                for r in self.rows.get("loadouts", ())
            ],
            "vetoes": [{"side_by": None, "side": None} | r for r in self.rows.get("vetoes", ())],
            "teams": [
                {"team": team, "name": name, "tracked": team not in self.untracked, "tag": team[:4]}
                | NO_FACTS
                | self.facts.get(team, {})
                for team, name in self.names.items()
            ],
            "players": [
                {"player": self.player(who), "name": name, "country": None, "region": None}
                | self.places.get(who, {})
                for who, name in self.handles.items()
            ],
            "versions": [{"load": 1, "evaluation": 1 if self.evaluation else None}],
        }

    def save(self, url: str) -> None:
        engine = connect(url, read_only=False)
        try:
            with engine.begin() as db:
                db.execute(text("create schema api"))
                db.execute(text("create schema data_loading"))
                t.metadata.create_all(db)
                for name, rows in self._tables().items():
                    if rows:
                        db.execute(t.metadata.tables[f"api.{name}"].insert(), rows)
                if self.evaluation:
                    row = {"id": 1, "result": self.evaluation.model_dump(mode="json")}
                    db.execute(t.evaluations.insert(), row)
        finally:
            engine.dispose()


UNTESTED = RepeatNote(
    statistic="share_gain", maps=0, teams=0, value=None, low=None, high=None, baseline=None
)


def evaluation_of(**tests: Evidence) -> Evaluation:
    note = UNTESTED.model_dump()
    return Evaluation(
        features=[FeatureNote(**note, key=k, label=k, evidence=e) for k, e in tests.items()],
        habit_notes=[],
        spots_own=UNTESTED,
        spots_seen=UNTESTED,
        spots_standard=UNTESTED,
        spots_player=UNTESTED,
        spots_player_placeable=UNTESTED,
        first_ban=UNTESTED,
        veto_holdout=VetoHoldoutNote(vetoed_series=0, scored_series=0, before=[], live=[]),
        operator_curve=[Share(count=0, total=0) for _ in TIME_WINDOWS],
        agent_pool=UNTESTED,
    )


SITE, FRONT, LONG = (0.3, 0.4), (0.6, 0.6), (0.7, 0.3)


def played_out(world: World, ours: str, theirs: str, rounds: int = len(WON)) -> None:
    for number in range(1, rounds + 1):
        sova, omen, killjoy = (ours, 1), (ours, 2), (ours, 3)
        world.cast(number, 3.0, sova, "recon-bolt", SITE, slot="ability 2")
        world.cast(number, 4.0, omen, "dark-cover", FRONT, slot="ability 2")
        world.cast(number, 5.0, omen, "paranoia", FRONT, slot="ability 1")
        world.cast(number, 2.0, killjoy, "nanoswarm", LONG, slot="grenade")
        world.cast(number, 6.0, (theirs, 2), "dark-cover", LONG, slot="ability 2")
        world.damage(number, (ours, 0), (theirs, 0), amount=150, part="head", place=FRONT)
        world.damage(number, killjoy, (theirs, 1), ability="nanoswarm", part="other", place=LONG)
        weapon = "operator" if number in {3, 4, 15, 16} else "vandal"
        world.kill(number, 12.0, (ours, 0), (theirs, 0), weapon=weapon, stood=SITE, fell=FRONT)
        world.kill(number, 14.0, (theirs, 1), (ours, 0), stood=LONG, fell=SITE)
        world.kill(number, 16.0, (ours, 1), (theirs, 1), stood=SITE, fell=LONG)
        world.stand(number, (ours, 0), SITE, weapon=weapon)
        world.stand(number, (ours, 1), FRONT)
        world.stand(number, (theirs, 0), LONG)
        attacker = ours if world.attacker(number) == ours else theirs
        world.spike(number, 30.0, (attacker, 4), SITE)


def three_team_league(days: int = 12) -> World:
    teams = ["alpha-esports", "beta", "gamma"]
    world = World(names={"alpha-esports": "Alpha Esports", "beta": "Beta", "gamma": "Gamma"})
    guns = {(number, 0): "operator" for number in (3, 4, 15, 16)}
    for day in range(days):
        ours, theirs = teams[day % 3], teams[(day + 1) % 3]
        name, first = f"day {day}", START + timedelta(days=7 * day)
        event = "Masters Toronto 2026" if 2 * day < days else "Champions Shanghai 2026"
        game = partial(
            world.game,
            series=name,
            event=event,
            league=event.split(maxsplit=1)[0],
            patch="12.01" if 2 * day < days else "12.05",
        )
        for number, map_name in enumerate(("ascent", "bind"), 1):
            when = first + timedelta(hours=number)
            one, two = Side(ours, guns=guns), Side(theirs, buys={2: "eco", 3: "half"})
            won = WON if (day + number) % 3 else WON.translate({49: 50, 50: 49})
            game(one, two, won=won, map_name=map_name, number=number, when=when)
            played_out(world, ours, theirs)
        world.veto(
            name,
            ("ban", ours, "haven"),
            ("ban", theirs, "lotus"),
            ("pick", ours, "ascent"),
            ("pick", theirs, "bind"),
            ("ban", ours, "split"),
            ("ban", theirs, "pearl"),
            ("decider", None, "breeze"),
        )
    return world
