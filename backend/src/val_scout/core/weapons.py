# Weapon tiers, after the Riot catalog's weapon categories (the display name in lower case is the
# loadout item id). A player's tier is their primary weapon's, else the sidearm's.

from enum import StrEnum


class WeaponTier(StrEnum):
    sidearm = "sidearm"
    smg = "smg"
    shotgun = "shotgun"
    rifle = "rifle"
    sniper = "sniper"
    heavy = "heavy"


PRIMARY_TIERS = (
    WeaponTier.sniper,
    WeaponTier.heavy,
    WeaponTier.rifle,
    WeaponTier.shotgun,
    WeaponTier.smg,
)

TIERS: dict[str, WeaponTier] = {
    **dict.fromkeys(
        ("classic", "shorty", "frenzy", "ghost", "bandit", "sheriff"), WeaponTier.sidearm
    ),
    **dict.fromkeys(("stinger", "spectre"), WeaponTier.smg),
    **dict.fromkeys(("bucky", "judge"), WeaponTier.shotgun),
    **dict.fromkeys(("bulldog", "guardian", "phantom", "vandal", "warden"), WeaponTier.rifle),
    **dict.fromkeys(("marshal", "outlaw", "operator"), WeaponTier.sniper),
    **dict.fromkeys(("ares", "odin"), WeaponTier.heavy),
}


def tier_weapons(tier: WeaponTier) -> list[str]:
    return [w for w, t in TIERS.items() if t == tier]
