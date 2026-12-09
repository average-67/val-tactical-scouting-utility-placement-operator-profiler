# Utility classes of the abilities in the data, in the order coaches ask for them.
#
# Ultimates come from the supplement's `slot`; the rest from this table, by GRID ability ID.


CLASSES = ("placeable", "recon", "smoke", "stall", "flash", "ultimate", "other")

_BY_CLASS = {
    # sentinel setups and other things left on the map
    "placeable": (
        "trapwire spycam alarmbot nanoswarm turret razorvine shear trademark rendezvous "
        "barrier-mesh sonic-sensor barrier-orb zero-point"
    ),
    "recon": "recon-bolt owl-drone haunt prowler stealth-drone trailblazer fakeout wingman",
    "smoke": (
        "dark-cover sky-smoke cloudburst toxic-screen poison-cloud cyber-cage ruse "
        "nebula-dissipate stars cove high-tide cascade blaze contingency"
    ),
    "stall": (
        "snake-bite incendiary hot-hands paint-shells shock-bolt fault-line aftershock slow-orb "
        "nova-pulse gravity-well frag-ment mosh-pit special-delivery guided-salvo gravnet "
        "undercut saturate seize meddle boom-bot"
    ),
    "flash": (
        "flashpoint paranoia blindside curveball flash-drive guiding-light arc-rose leer dizzy"
    ),
}
CLASS_OF = {a: c for c, names in _BY_CLASS.items() for a in names.split()}


def utility_class(ability: str | None, slot: str | None) -> str:
    return "ultimate" if slot == "ULTIMATE" else CLASS_OF.get(ability or "", "other")
