from val_scout.core.weapons import PRIMARY_TIERS, TIERS, WeaponTier, tier_weapons


def test_every_weapon_has_one_tier() -> None:
    assert TIERS["operator"] == WeaponTier.sniper
    assert TIERS["odin"] == TIERS["ares"] == WeaponTier.heavy
    assert TIERS["judge"] == WeaponTier.shotgun
    assert TIERS["classic"] == WeaponTier.sidearm


def test_a_tier_lists_its_weapons() -> None:
    assert tier_weapons(WeaponTier.smg) == ["stinger", "spectre"]
    assert set(PRIMARY_TIERS) | {WeaponTier.sidearm} == set(WeaponTier)
