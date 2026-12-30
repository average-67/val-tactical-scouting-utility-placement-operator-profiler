# The run: which tests, in which order and family. Each test lives in its own module.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Share
from val_scout.core.rules import (
    HOLDER_AGENT_TEST,
    LIGHT_RECENT_TEST,
    OPERATOR_WINDOWS_TEST,
    OUTLAW_HOLDER_AGENT_TEST,
    SPOT_PLACEABLE_TEST,
    SPOT_PLAYER_TEST,
    SPOTS_OWN_ACROSS_TEST,
    SPOTS_STANDARD_ACROSS_TEST,
    UTILITY_EARLY_5_TEST,
)
from val_scout.core.windows import ALL
from val_scout.dao.build_pool import per_map
from val_scout.dao.build_reads import evaluation as evaluation_reads
from val_scout.evaluate import (
    across_events,
    aim,
    angles,
    first_ban,
    flags,
    halves,
    hits,
    holder,
    next_agents,
    player_holdout,
    protect,
    recent,
    review,
    spots_player,
    spots_team,
    traits,
    veto_holdout,
    win_chance,
)
from val_scout.evaluate.bootstrap import share_gain
from val_scout.evaluate.family import settle
from val_scout.evaluate.notes import feature_note, habit_note, team_note
from val_scout.schemas.enums import HabitKey, HabitTest, Side, Weapon
from val_scout.schemas.evaluation import Evaluation, FeatureNote, HabitNote
from val_scout.services import habits, rows
from val_scout.services.ledger import Ledger
from val_scout.services.operator import timing as operator_timing
from val_scout.services.spots import build as spots

if TYPE_CHECKING:
    from collections.abc import Mapping

    from sqlalchemy import Connection, Subquery

EVALUATION_VERSION = 30
LEFTOVER_LABELS = {
    LIGHT_RECENT_TEST: "light buy after a lost pistol: the team's last 3 series blended (10 rounds "
    "of its shrunk rate) against its shrunk rate, series by series, Brier skill over rounds",
    OPERATOR_WINDOWS_TEST: "Operator on defense, forward or held back in each 20 s window: the "
    "team's rate on the map shrunk with 100 rounds against the league's, forecast event by event, "
    f"Brier skill over rounds (team, map and window with {across_events.WINDOW_LEAST}+ "
    "earlier rounds)",
    UTILITY_EARLY_5_TEST: "share of a team-side's casts in the first 5 s after the buy phase, "
    "forecast event by event, Brier skill over casts",
    SPOTS_OWN_ACROSS_TEST: "setup spots from the earlier events, seen again at the team's latest "
    "event, against the league's rate of the same spots (share gain)",
    SPOTS_STANDARD_ACROSS_TEST: "the league's standard spots from the team's earlier events, seen "
    "again at its latest event, against the league's rate (share gain)",
    HOLDER_AGENT_TEST: "Operator holder named by agent: of the players in the team's latest "
    "earlier map, the one whose agent the league holds it on most, against the one who held it "
    "most, event by event, hits on maps where the team held it",
    OUTLAW_HOLDER_AGENT_TEST: "Outlaw holder named by agent, the same",
}


class SpotSplits(NamedTuple):
    halves: spots_team.Split
    newest_event: spots_team.Split
    played: list[player_holdout.Played]


class MapSpots(NamedTuple):
    halves: tuple[spots_team.Counts, spots_team.Counts]
    newest_event: tuple[spots_team.Counts, spots_team.Counts]
    player: tuple[spots_player.Counts, spots_player.Maps]


def _spots_of_map(conn: Connection, m: str, splits: SpotSplits) -> MapSpots:
    place = spots.place(conn, ALL, m)
    return MapSpots(
        spots_team.of_map(place, splits.halves),
        spots_team.of_map(place, splits.newest_event),
        spots_player.of_map(conn, m, splits.played),
    )


def _habits(
    conn: Connection,
    u: Subquery,
    per_game: Mapping[str, list[tuple]],
    later: set[tuple[str, str]],
    games: Mapping[str, set[str]],
) -> list[HabitNote]:
    split = halves.Halves(per_game, later, games)
    comps = share_gain(halves.comps(conn, u, later)).without_p()
    comp = team_note(HabitTest.share_gain, comps, games)
    return [
        split.correlated(HabitKey.pace, Side.attacker),
        split.correlated(HabitKey.pace, Side.defender),
        split.correlated(HabitKey.trade),
        split.skilled(HabitKey.operator_gun_buys),
        split.correlated(HabitKey.post_plant, Side.attacker),
        split.correlated(HabitKey.spacing, Side.attacker),
        split.skilled(HabitKey.pistol),
        habit_note(HabitKey.comp, None, comp),
        habit_note(HabitKey.light_buy, None, across_events.light_buy(conn, u, per_game)),
    ]


def _leftovers(
    conn: Connection,
    u: Subquery,
    per_game: Mapping[str, list[tuple]],
    games: Mapping[str, set[str]],
    spots_across: tuple[spots_team.Counts, spots_team.Counts],
) -> list[FeatureNote]:
    own, standard = spots_across
    notes = {
        LIGHT_RECENT_TEST: recent.run(conn, u, per_game),
        OPERATOR_WINDOWS_TEST: across_events.operator_windows(conn, u),
        UTILITY_EARLY_5_TEST: across_events.utility_timing(conn, u),
        SPOTS_OWN_ACROSS_TEST: team_note(HabitTest.share_gain, share_gain(own), games),
        SPOTS_STANDARD_ACROSS_TEST: team_note(HabitTest.share_gain, share_gain(standard), games),
        HOLDER_AGENT_TEST: holder.run(conn, u, Weapon.operator),
        OUTLAW_HOLDER_AGENT_TEST: holder.run(conn, u, Weapon.outlaw),
    }
    return settle([feature_note(note, key, LEFTOVER_LABELS[key]) for key, note in notes.items()])


def evaluate(conn: Connection, workers: int = 1) -> Evaluation:
    u = rows.units(conn)
    units = evaluation_reads.unit_games(conn, u)
    later = halves.later_games((t, g, at) for t, g, at, _ in units)
    games: dict[str, set[str]] = defaultdict(set)
    for team, game, _, _ in units:
        games[team].add(game)
    per_game = habits.per_game(conn)
    played = player_holdout.from_rows(evaluation_reads.player_maps(conn, u))
    earlier = {(t, g) for t, g, _, _ in units} - later
    on_maps = per_map(
        conn,
        Counter(m for *_, m in units),
        _spots_of_map,
        SpotSplits((earlier, later), spots_team.newest_event(conn, u), played),
        workers,
    ).values()
    own, standard = spots_team.total(found.halves for found in on_maps)
    player_spots = spots_player.notes(found.player for found in on_maps)
    win_note, under_note, win_bands = win_chance.run(conn)
    vetoed, replay = veto_holdout.holdout(conn)
    agent_notes, agents, by_last = next_agents.holdout(conn)
    return Evaluation(
        features=[
            win_note,
            under_note,
            *protect.run(conn, u),
            *review.holdout(Ledger(conn, u)),
            *aim.holdout(conn, u),
            *angles.holdout(conn, u),
            *hits.holdout(conn, u),
            *agent_notes,
            *traits.run(conn, u),
            *flags.run(conn, u),
            *across_events.run(conn, u, per_game),
            *_leftovers(
                conn,
                u,
                per_game,
                games,
                spots_team.total(found.newest_event for found in on_maps),
            ),
        ],
        win_bands=win_bands,
        habit_notes=_habits(conn, u, per_game, later, games),
        operator_curve=[Share(count=x, total=n) for x, n in operator_timing.league_curve(conn)],
        agent_pool=player_holdout.pool_test(played).note(),
        spots_player=player_spots[SPOT_PLAYER_TEST],
        spots_player_placeable=player_spots[SPOT_PLACEABLE_TEST],
        spots_own=team_note(HabitTest.share_gain, share_gain(own).without_p(), games),
        spots_standard=team_note(HabitTest.share_gain, share_gain(standard).without_p(), games),
        first_ban=first_ban.run(conn, u, games),
        veto_holdout=vetoed,
        replay=replay,
        agents=agents,
        agents_by_last=by_last,
    )
