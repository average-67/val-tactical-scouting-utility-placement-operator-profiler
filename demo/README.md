# Demo page

One self-contained HTML file that shows every feature of the API the way the final frontend will show it. It is a capability showcase and a design sketch for the frontend, not the product UI.

## How to open

1. Start the API: `uv run val-scout serve` (over the app database from `uv run val-scout export`).
1. Open `http://127.0.0.1:8200/`: the API serves the page at `/`. Or open `demo/index.html` as a file. The API address defaults to the server the page came from (`http://127.0.0.1:8200` for a file); change it with `?api=http://host:port` or under "Connection", which also takes the password of a hosted API.

Or serve the folder: `python -m http.server -d demo 8080`, then open http://localhost:8080/?api=http://127.0.0.1:8200.

Tests: `node --test demo/test.cjs` (no install; CI runs it).

## What it shows

The top bar picks who we are (Cloud9 or Cloud9 Game Changers), the opponent, the map and the games counted (all, a season or one event; the choices come from `/filters` for the team and map). The evidence line under the bar gives the maps and rounds behind the page. Every sentence is built from the codes and values of the API: one table of words per code enum, `x/n` from each rate, maps from the map layers, error messages from the error code.

Sections, in order, each with a question, headline sentences in the form "**27%** 68/248 rounds", then one visual:

1. **Record and maps** (`/overview`): series record and the win rate per map.
1. **Utility placement** (`/maps/utility`, `/spots`): a heatmap of casts by ability class (placeables first), ability and side; numbered repeated spots with the team's rate, other teams' rate on the same agent and a tag (their habit, standard lineup, seen). Positions are where the caster stood, not where the ability landed.
1. **Operator profiler** (`/operator`, `/operator/timing`): hold rate by side, buy and map; who holds it; opening duels against the league; defense stance (forward or held back) by time window, with a map of where holders stood.
1. **Habits that repeat and history only** (`/habits`): each habit against the league, tagged by whether it held from earlier to later games.
1. **Map veto** (`/veto`): bans, first bans and picks, and "once X is out they pick Y" pairs.
1. **Players and agents** (`/players`).
1. **Matchup** (`/matchup`): we and they side by side, and our defense spots with their attack casts near them.
1. **Our sheet against them** (`/sheet`): every stored answer per map in one table.

Every number shows x/n and a "thin" tag when the API marks the sample small. A section the API refuses shows the reason in words, for example "Pick a map to see this section."
