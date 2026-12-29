# Coach-requested class order; ultimates use the supplement's slot, others the GRID ability ID.


CLASSES = ("placeable", "recon", "smoke", "wall", "stall", "flash", "ultimate", "other")

_BY_CLASS = {
    "placeable": (
        "trapwire spycam alarmbot nanoswarm turret razorvine trademark rendezvous "
        "barrier-mesh sonic-sensor barrier-orb zero-point"
    ),
    "recon": "recon-bolt owl-drone haunt prowler stealth-drone trailblazer fakeout wingman",
    "smoke": (
        "dark-cover sky-smoke cloudburst toxic-screen poison-cloud cyber-cage ruse "
        "nebula-dissipate stars cove cascade contingency"
    ),
    "wall": "shear fast-lane blaze high-tide",
    "stall": (
        "snake-bite incendiary hot-hands paint-shells shock-bolt fault-line aftershock slow-orb "
        "nova-pulse gravity-well frag-ment mosh-pit special-delivery guided-salvo gravnet "
        "undercut saturate seize meddle boom-bot"
    ),
    "flash": (
        "flashpoint paranoia blindside curveball flash-drive guiding-light arc-rose leer dizzy"
    ),
}
# movement is kind `other` by name, outside CLASS_OF: it holds no ground, so no spot is built on it
MOVEMENT = frozenset(
    ["high-gear", "gatecrash", "tailwind", "updraft", "shrouded-step", "light-speed", "refract"]
)
NOT_UTILITY = MOVEMENT | {"stars", "headhunter", "dismiss"}
CLASS_OF = {a: c for c, names in _BY_CLASS.items() for a in names.split()}
_ULTIMATES = (
    "annihilation armageddon bassquake blade-storm convergent-paths cosmic-divide "
    "dimensional-drift empress evolution from-the-shadows hunter's-fury kill-contract lockdown "
    "neural-theft nightfall not-dead-yet null-cmd orbital-strike overdrive reckoning resurrection "
    "rolling-thunder run-it-back seekers showstopper steel-garden thrash tour-de-force viper's-pit"
)
ULTIMATES = frozenset(_ULTIMATES.split())


def utility_class(ability: str | None, slot: str | None) -> str:
    return "ultimate" if slot == "ULTIMATE" else CLASS_OF.get(ability or "", "other")


def kind_of(ability: str) -> str:
    return CLASS_OF.get(ability, "other")


def names_of(kind: str) -> list[str]:
    return sorted(a for a, c in CLASS_OF.items() if c == kind)


# The kinds the tested rules of /maps/utility were run with.
# Served as tested, so not `utility_class`.
RULE_WALLS = frozenset(["barrier-orb", "shear", "blaze", "high-tide"])
RULE_SMOKE_WALLS = frozenset(["blaze", "high-tide"])


def rule_kind(ability: str | None, slot: str | None) -> str:
    if ability in RULE_WALLS:
        return "wall"
    return "other" if ability == "fast-lane" else utility_class(ability, slot)


def rule_smoke(ability: str | None, slot: str | None) -> bool:
    return slot != "ULTIMATE" and (kind_of(ability or "") == "smoke" or ability in RULE_SMOKE_WALLS)
