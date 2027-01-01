import re
import unicodedata
from typing import NamedTuple

OLD_NAMES = {
    "VCT Masters - Group Stage 2023": "VALORANT Masters - Masters Tokyo",
    "VCT Masters": "VALORANT Masters",
}


class TournamentName(NamedTuple):
    event: str
    stage: str | None
    group: str | None


def slug(name: str) -> str:
    folded = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", folded.lower()).strip("-")


def event_name(text: str) -> str:
    for old, new in OLD_NAMES.items():
        text = text.replace(old, new)
    return text.strip()


def tournament_name(text: str) -> TournamentName:
    text = event_name(text)
    found = re.match(r"^(.*?)\s*\((.*)\)\s*$", text)
    if not found:
        return TournamentName(text, None, None)
    stage, _, group = (part.strip() for part in found[2].partition(":"))
    has_group = group and slug(group.replace("_", " ")) != slug(stage)
    return TournamentName(found[1].strip(), stage, group if has_group else None)


def league_of(event: str) -> str:
    return re.sub(r" 20\d\d( Season Finals)?$", "", event.split(" - ", 1)[0].strip())


def season_of(event: str) -> int | None:
    years = re.findall(r"\b(20\d\d)\b", event)
    return int(years[-1]) if years else None
