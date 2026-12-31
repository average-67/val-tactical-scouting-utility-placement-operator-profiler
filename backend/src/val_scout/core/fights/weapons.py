from enum import StrEnum


class WeaponTier(StrEnum):
    sidearm = "sidearm"
    smg = "smg"
    shotgun = "shotgun"
    rifle = "rifle"
    sniper = "sniper"
    heavy = "heavy"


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
