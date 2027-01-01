from typing import TYPE_CHECKING

from grid_loader.rows.tables import (
    PlayerRoundAbilityRow,
    PlayerRoundRow,
    PlayerRoundWeaponRow,
    RoundRow,
    TeamRoundRow,
)

if TYPE_CHECKING:
    from collections.abc import Mapping

    from grid_loader.read.models import Game, Loadout, PlayerRound
    from grid_loader.rows.numbers import Ids
    from grid_loader.rows.tables import Rows

SIDEARM, FREE_PISTOL = "sidearm", "classic"
SMALL = frozenset({None, SIDEARM, "melee"})
SHIELDS = {"heavyshield": "heavy", "lightshield": "light"}


def round_rows(game: Game, ids: Ids, weapon_kinds: Mapping[str, str]) -> Rows:
    game_id = ids.games[game.grid_id]
    team_of = {p.grid_id: ids.teams[p.team] for p in game.players}
    played = [(r.number, p) for r in game.rounds for p in r.players if p.player in team_of]
    return {
        RoundRow: [
            RoundRow(game_id, r.number, r.win_type, r.is_after_timeout, r.decided_at, r.ended_at)
            for r in game.rounds
        ],
        TeamRoundRow: [
            TeamRoundRow(game_id, r.number, ids.teams[team], side, is_winner)
            for r in game.rounds
            for team, (side, is_winner) in r.teams.items()
        ],
        PlayerRoundRow: [
            PlayerRoundRow(
                game_id,
                number,
                ids.players[p.player],
                team_of[p.player],
                *p.numbers,
                **_loadout(p.loadout, ids, weapon_kinds),
            )
            for number, p in played
        ],
        PlayerRoundWeaponRow: [
            PlayerRoundWeaponRow(game_id, number, ids.players[p.player], ids.weapons[weapon], kills)
            for number, p in played
            for weapon, kills in p.weapons.items()
            if weapon in ids.weapons
        ],
        PlayerRoundAbilityRow: [
            PlayerRoundAbilityRow(
                game_id, number, ids.players[p.player], ids.abilities[ability], unused
            )
            for number, p in played
            for ability, unused in _unused(p).items()
        ],
    }


def big_gun(items: list[str], kinds: Mapping[str, str]) -> str | None:
    return next((item for item in items if kinds.get(item) not in SMALL), None)


def sidearm(items: list[str], kinds: Mapping[str, str]) -> str | None:
    pistols = [item for item in items if kinds.get(item) == SIDEARM]
    return min(pistols, key=lambda item: item == FREE_PISTOL, default=None)


def _loadout(found: Loadout | None, ids: Ids, kinds: Mapping[str, str]) -> dict:
    items = found.items if found else []
    guns = {
        "primary_weapon_id": big_gun(items, kinds),
        "sidearm_id": sidearm(items, kinds),
        "kept_weapon_id": big_gun(found.items_before, kinds) if found else None,
    }
    return {column: ids.weapons.get(gun or "") for column, gun in guns.items()} | {
        "has_used_ultimate": found and found.has_used_ultimate,
        "shield": next((size for item, size in SHIELDS.items() if item in items), None),
        "credits_before_buy": found and found.credits_before,
        "credits_after_buy": found and found.credits_after,
        "loadout_value": found and found.worth,
    }


def _unused(played: PlayerRound) -> dict[str, int]:
    return played.loadout.unused if played.loadout else {}
