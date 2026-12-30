"""Speed of every question, for random teams and years:  python bench.py"""

import json, random, statistics, time
from concurrent.futures import ThreadPoolExecutor

from config import WORK
from questions import ask, named, pool

random.seed(7)
teams = [
    r["team"]
    for r in ask(
        "select team from team_game_facts group by 1 having count(*) >= 20 order by 1", {}
    )[0]
]
qs, all_ms = named(), {}
for sql in qs.values():  # prepare once
    ask(sql, {"team": teams[0], "year": 0})
print(
    f"{len(teams)} teams with 20 games or more; milliseconds, all years and 2026\n{'question':45} {'middle':>7} {'slowest':>8} {'rows':>6}"
)
for n, sql in qs.items():
    got = [ask(sql, {"team": t, "year": y}) for t in random.choices(teams, k=13) for y in (0, 2026)]
    ms = sorted(m for _, m in got)
    all_ms[n] = {
        "ms": round(statistics.median(ms), 1),
        "slow": round(ms[-1], 1),
        "rows": round(statistics.median(len(r) for r, _ in got)),
    }
    print(f"{n:45} {all_ms[n]['ms']:7.1f} {ms[-1]:8.1f} {all_ms[n]['rows']:6}")


def page(team: str) -> float:  # a whole page: every question, four at a time as a browser would
    t = time.perf_counter()
    with ThreadPoolExecutor(4) as p:
        list(p.map(lambda s: ask(s, {"team": team, "year": 2026}), qs.values()))
    return (time.perf_counter() - t) * 1000


one = statistics.median(page(t) for t in random.choices(teams, k=15))
with ThreadPoolExecutor(10) as p:
    ten = sorted(p.map(page, random.choices(teams, k=40)))
print(
    f"whole page, all {len(qs)} questions: {one:.0f} ms; 10 visitors at once: middle {statistics.median(ten):.0f} ms, slowest {ten[-1]:.0f} ms"
)
(WORK / "speed.json").write_text(
    json.dumps(
        {
            "questions": all_ms,
            "page": round(one),
            "ten": round(statistics.median(ten)),
            "ten_slow": round(ten[-1]),
        }
    )
)
pool().close()
