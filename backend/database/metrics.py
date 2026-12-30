"""Turns a wish into one SQL question: which metrics, split by what, for which games.

    sql, values = question(["win_rate", "pistols_won"], by=["opponent"], where={"team": "Cloud9", "year": 2026}, columns=...)

Every metric comes with its sample: <name>_n, how many games, rounds or players were counted, so "x of n" can always be shown.
`by` and `where` take every column of team_game_facts (player_game_facts for player metrics), and every column of
the table a metric counts, e.g. side or buy. A list means "one of these"; "from" and "until" are dates; "last" is the latest N games.
"""

import tomllib
from collections import defaultdict

from config import HOME

FACTS = {"team": "team_game_facts", "player": "player_game_facts"}
GAMES = ("from", "until", "last")  # filters that are not columns


def registry() -> dict[str, dict]:
    return tomllib.loads((HOME / "metrics.toml").read_text(encoding="utf-8"))


def question(
    names: list[str], by: list[str], where: dict, columns: dict[str, set[str]]
) -> tuple[str, dict]:
    """`columns`: the columns of every table and view, read from the database. Only names found there reach the SQL."""
    known = registry()
    if not names or (bad := [n for n in names if n not in known]):
        raise ValueError(f"unknown metric: {', '.join(bad) if names else 'none given'}")
    where = {k: v for k, v in where.items() if v not in (None, "", [])}
    values = {f"v{i}": v for i, v in enumerate(where.values())}
    asked = [c for c in [*by, *where] if c not in GAMES]

    def kind(m: dict) -> str:
        has = columns[m["table"]]
        by_team, by_player = "team" in m or "team_id" in has, "player" in m or "player_id" in has
        # events know the team and the player: count them by team unless the question is about players
        if (
            by_team
            and by_player
            and m.get("per_game")
            and all(c in columns[FACTS["team"]] or c in has for c in asked)
        ):
            return "team"
        return "player" if by_player else "team"

    def place(
        name: str, col: str
    ) -> str:  # where a column lives: with the game (f) or in the counted table (x)
        m = known[name]
        if col in columns[FACTS[kind(m)]]:
            return f"f.{col}"
        if col in columns[m["table"]]:
            return f"x.{col}"
        raise ValueError(f"{name} cannot be split or filtered by {col}")

    def conditions(name: str) -> list[str]:
        out = []
        for i, (col, value) in enumerate(where.items()):
            if col in ("from", "until"):
                out.append(f"f.started_at {'>=' if col == 'from' else '<='} %(v{i})s::timestamptz")
            elif col != "last":
                c = place(name, col)
                out.append(
                    f"{c}::text = any(%(v{i})s::text[])"
                    if isinstance(value, list)
                    else f"{c} = %(v{i})s"
                )
        if "last" in where:
            same = " and ".join(c for c in out if c.startswith("f.")) or "true"
            out.append(
                f"f.game_id in (select f.game_id from {FACTS[kind(known[name])]} f where {same} group by f.game_id, f.started_at order by f.started_at desc limit %(v{list(where).index('last')})s)"
            )
        return out

    # metrics that read the same rows are counted together, in one pass
    groups = defaultdict(list)
    for n in names:
        m = known[n]
        groups[
            n if m.get("per_game") else (m["table"], m.get("where"), m.get("needs"), kind(m))
        ].append(n)
    keys, parts = [f"k{i}" for i in range(len(by))], []
    for i, members in enumerate(groups.values()):
        first = members[0]
        m = known[first]
        k = kind(m)
        who = f"f.{k}_id = x.{m.get(k, f'{k}_id')}"
        cols = [place(first, c) for c in by]
        need = [f"({m['needs']})"] if "needs" in m else []
        rows = (
            " and ".join(
                [*conditions(first), *need, *([f"({m['where']})"] if "where" in m else [])]
            )
            or "true"
        )
        split = lambda pairs: "".join(f"{c} as {key}, " for key, c in pairs)
        end = lambda pairs: (
            f" group by {', '.join(str(j + 1) for j in range(len(pairs)))}" if pairs else ""
        )
        source = f"{FACTS[k]} f join {m['table']} x on x.game_id = f.game_id and {who}"
        pairs = list(zip(keys, cols))
        if m.get("per_game"):  # rows per game played; a game without a row counts as 0
            of_game = [p for p in pairs if p[1].startswith("f.")]
            games = (
                " and ".join([*(c for c in conditions(first) if not c.startswith("x.")), *need])
                or "true"
            )
            on = (
                " and ".join(f"a.{key} is not distinct from b.{key}" for key, _ in of_game)
                or "true"
            )
            head = "".join(f"{'a' if p in of_game else 'b'}.{p[0]}, " for p in pairs)
            parts.append(
                f"m{i} as (select {head}coalesce(b.v, 0)::float8 / nullif(a.n, 0) as {first}, a.n as {first}_n\n  from (select {split(of_game)}count(*) n from {FACTS[k]} f where {games}{end(of_game)}) a\n"
                f"  left join (select {split(pairs)}sum({m.get('value', '1')}) v from {source} where {rows}{end(pairs)}) b on {on})"
            )
        else:
            aggs = ", ".join(
                f"avg(({v})::{'int::float8' if is_flag(known[n]) else 'float8'}) as {n}, count({v}) as {n}_n"
                for n in members
                for v in [known[n]["value"]]
            )
            parts.append(
                f"m{i} as (select {split(pairs)}{aggs}\n  from {source}\n  where {rows}{end(pairs)})"
            )
    head = "".join(f'{key} as "{c}", ' for c, key in zip(by, keys))
    join = "m0" + "".join(
        f" full join m{i} using ({', '.join(keys)})" if keys else f" cross join m{i}"
        for i in range(1, len(parts))
    )
    order = f"\norder by {names[0]}_n desc nulls last, 1" if by else ""
    return "with " + ",\n".join(
        parts
    ) + f"\nselect {head}{', '.join(f'{n}, {n}_n' for n in names)}\nfrom {join}{order}", values


# a true/false value; a share that is already a number says so with number = true
def is_flag(m: dict) -> bool:
    return m["show"] == "share" and not m.get("number")
