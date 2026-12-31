DESCRIPTION = """
VALORANT match preparation for coaches: scouting reports, map play, single matches and a veto plan
against the next opponent, built on the GRID esports data.

**Fresh every morning.** Answers are counted from the database, which takes new matches from GRID
every night. `data_cut` in `/api/health` names the last event it holds.

**Names, not IDs.** Teams are keyed by name slug (`/api/teams`), players by handle, series by
`YYYY-MM-DD-slugA-slugB`.

**Numbers.** A share is `count` of `total` (12 of 20 rounds); the client divides it and greys a
small `total`. A record says what happened. A flag is a call that also held up on later games
(`/api/teams/{team}/flags`); `/api/accuracy` lists every test.

**Windows and filters.** `window` is "all", a season, an event or a range of patches;
`/api/teams/{team}/filters` lists those of a team. `map` and `opponent` narrow the games an answer
counts, `side`, `player`, `agent`, `role`, `ability` and `kind` narrow its rows. A filter the route
cannot apply is 422.

**Maps.** A position is a cell, `row * grid + col` on the minimap image named in `frame`. The place
of utility is where its caster stood. Times are seconds after the buy phase.

**Errors.** Every 401, 404, 422 and 429 is `{"code", "params"}`; the client words it.
`no_games_in_window` means no game fits the filters, `no_round_detail` that the games are there but
only with their results, `not_recorded` that nobody wrote it down (map vetoes of some events).

**Access.** With a password set, every route but `/api/health` asks for it: HTTP Basic, any user
name. Each client may send a limited number of requests a minute.

**Data licence.** Built on GRID esports data licensed for the Cloud9 x JetBrains hackathon only. The
API serves results, statistics and single matches, never the files, events or IDs of GRID.

**Riot notice.** Vantage is not endorsed by Riot Games; VALORANT is a trademark of Riot Games, Inc.
Game images come from Riot's VALORANT content catalog; no Riot logos are used.
"""
TAGS = [
    {
        "name": "data",
        "description": "What the data holds: health, teams, maps, filters, and the league-wide "
        "accuracy of each call (held-out tests against plain guesses).",
    },
    {"name": "team", "description": "One team's features, each beside the league."},
]
