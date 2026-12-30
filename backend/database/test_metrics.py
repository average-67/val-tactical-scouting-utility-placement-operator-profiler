"""Every metric runs with every kind of split, and some are counted a second way:  python test_metrics.py"""

from metrics import question, registry
from questions import ask, columns, pool

cols, slow = columns(), []


def get(names, by=(), **where):
    sql, v = question(names, list(by), where, cols)
    return ask(sql, v)


for n in registry():
    for by in ([], ["opponent"], ["league", "year"], ["player"]):
        try:
            rows, ms = get([n], by, team="Cloud9")
        except ValueError as e:
            assert by == ["player"], e  # a team metric has no player
            continue
        assert rows, (n, by)
        slow.append((ms, n, by))
        assert all(r[n] is None or r[f"{n}_n"] > 0 for r in rows), (n, rows[:2])
print(
    len(registry()),
    "metrics x 4 splits; slowest",
    [(round(m), n, b) for m, n, b in sorted(slow, reverse=True, key=lambda x: x[0])[:4]],
)

a = get(["win_rate"], team="Cloud9", year=2026)[0][0]
b = ask(
    "select avg(is_winner::int)::float8 w, count(*) n from team_games g join teams t on t.id = g.team_id join game_info i on i.game_id = g.game_id where t.name = 'Cloud9' and i.year = 2026",
    {},
)[0][0]
assert (a["win_rate"], a["win_rate_n"]) == (b["w"], b["n"]), (a, b)
last = get(["win_rate"], team="Cloud9", last=10)[0][0]
assert last["win_rate_n"] == 10, last
assert get(["win_rate"], ["year"], team=["Cloud9", "T1"])[0]
for bad in (
    {"names": ["win_rate; drop table teams"]},
    {"names": ["win_rate"], "by": ["is_winner); drop table teams"]},
    {"names": ["win_rate"], "x'": 1},
):
    try:
        get(**bad)
        raise SystemExit("a wrong name reached the database")
    except ValueError:
        pass
assert (
    get(["win_rate"], team="x' or true --")[0][0]["win_rate_n"] == 0
)  # values are never part of the SQL
try:
    ask("delete from teams", {})
    raise SystemExit("a page could change data")
except Exception as e:
    assert "read-only" in str(e), e

sql, v = question(
    ["rounds_won", "operator_rounds", "first_20s_abilities"],
    ["map"],
    {"team": "Cloud9", "side": "defender"},
    cols,
)
rows, ms = ask(sql, v)
print(round(ms), "ms", rows[:2])
sql, v = question(["operator_kills", "player_kills"], ["player"], {"team": "Cloud9"}, cols)
print(ask(sql, v)[0][:2])
sql, v = question(["rounds_won"], ["side", "buy_type"], {"team": "Cloud9"}, cols)
print(ask(sql, v)[0][:3])
print("all fine")
pool().close()
