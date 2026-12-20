# The routes the e2e and API tests call, and what the app refuses.

T = "/api/teams/alpha"
# the catalog routes
URLS = [
    "/api/teams",
    "/api/maps",
    "/api/accuracy",
    f"{T}/filters",
]
# the team features (the fixture has no veto: 404)
FEATURE_URLS = [
    f"{T}/players",
    f"{T}/players?window=cup",
    f"{T}/overview",
    f"{T}/overview?window=all",
    "/api/teams/beta/overview?window=2025",
    f"{T}/habits",
    f"{T}/habits?map=lotus&window=cup",
    f"{T}/operator",
    f"{T}/operator?window=cup",
    f"{T}/maps/operator?map=lotus",
    f"{T}/maps/utility?map=lotus",
    f"{T}/maps/utility?map=lotus&window=all",
    f"{T}/spots?map=lotus",
    f"{T}/counters",
    f"{T}/counters?window=cup",
    f"{T}/flags",
    f"{T}/flags?window=cup",
    f"{T}/history",
    f"{T}/history?window=cup&map=lotus",
    f"{T}/history?opponent=beta",
    "/api/teams/beta/spots?map=lotus&window=cup",
    f"{T}/matchup?opponent=beta",
    "/api/teams/beta/matchup?opponent=alpha&window=all",
    f"{T}/sheet?opponent=beta",
    f"{T}/sheet",
    "/api/teams/beta/sheet?opponent=alpha&window=cup",
]
SERVED = [
    "/api/health",
    *URLS,
    *FEATURE_URLS,
    f"{T}/filters?map=lotus",
]
# what the app refuses, with the status it answers
REFUSED = {
    "/api/games/g1": 404,
    "/api/series/s1/preview": 404,
    f"{T}/report?map=lotus": 404,
    f"{T}/veto": 404,
    f"{T}/protect": 404,
    f"{T}/replay/2025-01-02-alpha-beta": 404,
    f"{T}/review/2025-01-02-alpha-beta": 404,
    f"{T}/overview?window=nope": 404,
}
# the request rules: an unknown window is 404, a map view needs a known map, a matchup a known
# opponent other than the team
WINDOW_OFF = {
    f"{T}/overview?window=nope": 404,
    f"{T}/veto?window=nope": 404,
    f"{T}/spots?map=lotus&window=nope": 404,
    f"{T}/spots": 422,
    f"{T}/maps/operator": 422,
    f"{T}/maps/utility?map=atlantis": 404,
    f"{T}/matchup": 422,
    f"{T}/matchup?opponent=alpha": 422,
    f"{T}/sheet?opponent=nope": 404,
    f"{T}/matchup?opponent=beta&window=nope": 404,
}
