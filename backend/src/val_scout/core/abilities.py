# Coach-requested class order; ultimates use the supplement's slot, others the GRID ability ID.


CLASSES = ("placeable", "recon", "smoke", "wall", "stall", "flash", "ultimate", "other")

_BY_CLASS = {
    # sentinel setups and other things left on the map
    "placeable": (
        "trapwire spycam alarmbot nanoswarm turret razorvine trademark rendezvous "
        "barrier-mesh sonic-sensor barrier-orb zero-point"
    ),
    "recon": "recon-bolt owl-drone haunt prowler stealth-drone trailblazer fakeout wingman",
    "smoke": (
        "dark-cover sky-smoke cloudburst toxic-screen poison-cloud cyber-cage ruse "
        "nebula-dissipate stars cove cascade contingency"
    ),
    # walls and barriers that block a line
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
MOVEMENT = frozenset(["high-gear", "gatecrash", "tailwind", "updraft", "shrouded-step"])
CLASS_OF = {a: c for c, names in _BY_CLASS.items() for a in names.split()}


def utility_class(ability: str | None, slot: str | None) -> str:
    return "ultimate" if slot == "ULTIMATE" else CLASS_OF.get(ability or "", "other")


# the kind of a cast ability when only its name is stored (the cells of /maps/utility)
def kind_of(ability: str) -> str:
    return CLASS_OF.get(ability, "other")


# the ability names of a kind, for SQL that cannot call `utility_class`
def names_of(kind: str) -> list[str]:
    return sorted(a for a, c in CLASS_OF.items() if c == kind)


# The kinds the tested rules of /maps/utility (MV-210, MV-234, MV-280) were run with: the research
# archive read barrier-orb, shear, blaze and high-tide as walls and fast-lane as `other`, and blaze
# and high-tide as smokes when the first smoke was timed. Served as tested, so not `utility_class`.
RULE_WALLS = frozenset(["barrier-orb", "shear", "blaze", "high-tide"])
RULE_SMOKE_WALLS = frozenset(["blaze", "high-tide"])


def rule_kind(ability: str | None, slot: str | None) -> str:
    if ability in RULE_WALLS:
        return "wall"
    return "other" if ability == "fast-lane" else utility_class(ability, slot)


def rule_smoke(ability: str | None, slot: str | None) -> bool:
    return slot != "ULTIMATE" and (kind_of(ability or "") == "smoke" or ability in RULE_SMOKE_WALLS)
