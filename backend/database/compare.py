"""Counts Vantage's numbers a second way, straight from the reader's file with the app's own map code, and compares."""

import sys
from collections import Counter

import duckdb

from config import BUILD
from pg import psql
from rows import MAP_CODES

from val_scout.core.minimaps import MAP_ALIASES, MINIMAPS, cell_of

db = duckdb.connect()
db.execute("set timezone = 'UTC'; set memory_limit = '1GB'")
db.execute(f"attach '{BUILD}' as b (read_only)")
db.execute(
    "create temp table g as select * replace (lower(map) as map) from b.games where started_at is not null"
)
for code, m in MAP_CODES.items():
    db.execute("update g set map = $2 where map = $1", [code, m])
q = lambda s: db.execute(s).fetchall()
pg = lambda s: [tuple(x.split("|")) for x in psql(s).splitlines()]
ID = {
    n: q(f"select distinct team1_id from g where team1_name = '{n}'")[0][0]
    for n in ("Cloud9", "Fnatic", "Paper Rex")
}


def same(what: str, mine: dict, theirs: dict) -> None:
    wrong = {
        k: (mine.get(k), theirs.get(k))
        for k in mine.keys() | theirs.keys()
        if mine.get(k) != theirs.get(k)
    }
    print(
        f"{'same' if not wrong else 'DIFFERENT'}: {what}, {len(mine)} values",
        dict(list(wrong.items())[:4]) if wrong else "",
    )
    if wrong:
        sys.exit(1)


for name, i in ID.items():
    same(
        f"{name}: rounds won by map and side",
        {
            k[:2]: k[2:]
            for k in pg(
                f"select lower(f.map), r.side, count(*), count(*) filter (where is_winner) from (select f.map, f.game_id, f.team_id from team_game_facts f where team = '{name}') f join team_rounds r using (game_id, team_id) group by 1, 2"
            )
        },
        {
            (m, s): (str(n), str(w))
            for m, s, n, w in q(
                f"select g.map, if(side = 'none', '', side), count(*), count(*) filter (where won) from b.rounds join g using (game_id) where team_id = '{i}' group by 1, 2"
            )
        },
    )
    kills = Counter()
    for m, s, x, y in q(
        f"select g.map, r.side, vx, vy from b.kills k join g using (game_id) join b.rounds r on r.game_id = k.game_id and r.round = k.round and r.team_id = k.killer_team where killer_team = '{i}'"
    ):
        if abs(x) < 40000 and abs(y) < 40000:
            kills[(m, s, str(cell_of(m, x, y)))] += 1
    same(
        f"{name}: kills per square of the minimap",
        {
            k[:3]: int(k[3])
            for k in pg(f"""select lower(f.map), r.side, least(floor(k.victim_y * 20), 19) * 20 + least(floor(k.victim_x * 20), 19) c, count(*) from team_game_facts f
        join events.kills k on k.game_id = f.game_id and k.killer_team_id = f.team_id join team_rounds r on r.game_id = k.game_id and r.round_number = k.round_number and r.team_id = f.team_id where f.team = '{name}' and k.victim_x is not null group by 1, 2, 3""")
        },
        dict(kills),
    )
    same(
        f"{name}: abilities used",
        {
            k[0]: k[1:]
            for k in pg(
                f"select a.slug, count(*), count(distinct f.game_id) from team_game_facts f join events.casts c on c.game_id = f.game_id and c.team_id = f.team_id join abilities a on a.id = c.ability_id where f.team = '{name}' group by 1"
            )
        },
        {
            n: (str(c), str(m))
            for n, c, m in q(
                f"select ability, count(*), count(distinct game_id) from b.casts join g using (game_id) where team_id = '{i}' group by 1"
            )
        },
    )
    same(
        f"{name}: buys and Operator rounds",
        {
            k[0]: k[1:]
            for k in pg(
                f"select r.buy_type, count(*), sum(cardinality(array_positions(r.weapons, 'operator'))), sum(r.loadout_value) from team_round_facts r join teams t on t.id = r.team_id where t.name = '{name}' and buy_type is not null and is_winner is not null group by 1"
            )
        },
        {
            b: (str(n), str(o), str(l))
            for b, n, o, l in q(
                f"select buy, count(*), sum(operators)::int, sum(loadout)::int from b.team_round x join g using (game_id) where team_id = '{i}' and buy is not null group by 1"
            )
        },
    )
one = lambda s: psql(s).strip()
for table, theirs in {
    "events.kills": "kills",
    "events.damage": "damage_events",
    "events.casts": "casts",
    "events.spike where action = 'planted'": "plants",
    "events.orbs": "orb_captures",
}.items():
    same(
        f"all rows of {table}",
        {"rows": one(f"select count(*) from {table}")},
        {"rows": str(q(f"select count(*) from b.{theirs} semi join g using (game_id)")[0][0])},
    )
same(
    "all damage",
    {"sum": one("select sum(amount) from events.damage")},
    {
        "sum": str(
            q("select sum(amount)::bigint from b.damage_events semi join g using (game_id)")[0][0]
        )
    },
)
# movement comes from other events than the kills: a player must have been near the spot at most 2 seconds before dying
near = pg("""select count(*), count(*) filter (where d < 0.08) from (select sqrt((m.xs[i] - k.victim_x) ^ 2 + (m.ys[i] - k.victim_y) ^ 2) d from (select *, floor(happened_at / 2)::int + 1 i from events.kills where game_id % 5 = 0 and happened_at >= 0) k
    join events.movement m on m.game_id = k.game_id and m.round_number = k.round_number and m.player_id = k.victim_id where m.xs[i] is not null) x""")[
    0
]
print(f"places before a death: {near[1]} of {near[0]} near the spot of the death")
assert int(near[1]) > 0.97 * int(near[0])
# and the reader's own places of the defenders, player by player, read within 0.2 seconds of the same moment
db.execute("attach ':memory:' as ids; create table ids.ids (kind varchar, source varchar, id int)")
db.executemany(
    "insert into ids.ids values (?, ?, ?)",
    pg("select kind, grid_id, id from data_loading.grid_ids where kind in ('game', 'player')"),
)
got = {
    k[:4]: (float(k[4]), float(k[5]))
    for k in pg(
        "select game_id, round_number, player_id, happened_at, x, y from movement_points where side = 'defender' and happened_at between 20 and 30 and game_id % 5 = 0"
    )
}
off = []
for (
    g,
    r,
    p,
    s,
    m,
    x,
    y,
) in q("""select a.id, round, b.id, (round(t / 2) * 2)::int, lower(map), x, y from b.defender_positions p join g using (game_id) join ids.ids a on a.kind = 'game' and a.source = game_id join ids.ids b on b.kind = 'player' and b.source = player_id
        where a.id % 5 = 0 and alive and t < 30 and abs(t - round(t / 2) * 2) < 0.2 and abs(x) < 40000"""):
    if at := got.get((str(g), str(r), str(p), str(s))):
        c = MINIMAPS[MAP_ALIASES.get(m, m)]
        off.append(
            abs(at[0] - (y * c.x_mult + c.x_add)) + abs(at[1] - (x * c.y_mult + c.y_add)) < 0.02
        )
print(f"places of defenders: {sum(off)} of {len(off)} the same")
assert len(off) > 1000 and sum(off) > 0.98 * len(off)
