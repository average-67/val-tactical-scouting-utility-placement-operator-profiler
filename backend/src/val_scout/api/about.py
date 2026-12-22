# The text of the API docs (/docs).

DESCRIPTION = """\
Scouting answers for a VALORANT coach preparing for one opponent: where the team casts its \
utility most often, how often it holds an Operator and who holds it, how it bans and picks \
maps, the habits the record shows, how it compares with the next opponent, and \
a one-page sheet per series. Every number answers a prep question and carries its sample.

**One data path.** Every route reads the aggregate-only app database written by `val-scout \
export` (`backend/data/app.duckdb`), the same wherever the API runs; `val-scout serve` refuses to \
start without it. Answers carry no GRID ID or round and no event stream; positions are map cells \
(a count per cell). What the hosted app may hold: `docs/decisions.md`.

**Counts.** Every share is a `Share`: `count` of `total`, in the unit its field name gives \
(`maps`, `rounds`). Show `count/total` ("12/20 rounds") next to every number and grey the small \
ones. Which calls were tested on later games, and which only record the past: \
`/api/accuracy`; \
the calls that held up: `/api/teams/{team}/flags`.

**Windows.** `window` = `all`, a season year (`2025`) or an event slug; \
`/api/teams/{team}/filters` lists the valid ones with the team's maps. An unknown window is \
404. Windows, never day counts.

**Team features.** Players, veto, habits, overview, Operator, Operator timing, the utility map, \
spots and the matchup are precomputed by `val-scout export` (the map views need `map`, the \
matchup and the sheet `opponent`); the sheet puts stored answers on one page. Unset `window` is \
all games in scope for the Operator, its timing, the utility map and spots, and the meta window \
for the rest (all games when the meta window is result-only). Nothing stored for the request is \
404 `no_games_in_window`, `no_round_detail` \
when the team has games there but none with round detail (result-only data), or `not_recorded` \
when the data never recorded the feature (map vetoes).

**Units.** The team map views give cells: `cell = row * grid + col` on the 0..1 frame of the map's \
catalog minimap image (`frame` in the answer). A utility position is the \
caster's position at the cast, not where the utility landed. Times are seconds after the buy \
phase ended.

**Access.** With `VAL_SCOUT_PASSWORD` set, every route but `/api/health` sits behind HTTP \
Basic (any user name, the shared password; without it: 401). `VAL_SCOUT_CORS_ORIGINS` lists the \
allowed browser origins (unset: localhost, 127.0.0.1 and file:// pages). Each client is limited to \
`VAL_SCOUT_RATE_LIMIT` requests a minute (default 1200; over it: 429). `VAL_SCOUT_APP_DB` points \
the API at another app database.

**Errors.** Every 404, 422, 401 and 429 answers `{"code", "params"}`: a stable code and the \
values for its message; the client words it.

**Data licence.** Built on GRID esports data licensed for the Cloud9 x JetBrains hackathon \
only. The data is never published; the API serves aggregates only.

**Riot notice.** val-scout is not endorsed by Riot Games; VALORANT is a trademark of Riot \
Games, Inc. No Riot art, logos or icons are used: map images are from the public content catalog.
"""
TAGS = [
    {
        "name": "data",
        "description": "What there is: health, teams, maps, filter values, accuracy.",
    },
    {
        "name": "team",
        "description": "One team's answers, stored per window: players to the sheet.",
    },
]
