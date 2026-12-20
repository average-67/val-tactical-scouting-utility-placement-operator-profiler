# Agent to role, from the Riot content catalog (agents; role displayName), lower-case agent names
# as the data stores them.

ROLES = ("duelist", "initiator", "controller", "sentinel")

_BY_ROLE = {
    "duelist": "hush iso jett neon phoenix raze reyna waylay yoru",
    "initiator": "breach fade gekko kayo skye sova tejo",
    "controller": "astra brimstone clove harbor miks omen viper",
    "sentinel": "chamber cypher deadlock killjoy sage veto vyse",
}
ROLE_OF = {a: r for r, names in _BY_ROLE.items() for a in names.split()}
