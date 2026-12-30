"""Help for rows.py: a working copy in DuckDB, and our own numbers."""

import csv, json, re, subprocess, tempfile, unicodedata

import duckdb

from config import BUILD, OPEN_ACCESS, REPO, SERIES, SINCE, STARTER, TITLE, WORK
from pg import psql


def slug(name: str) -> str:
    folded = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", folded.lower()).strip("-")


# places as PostgreSQL reads them, 4 digits; an unknown one stays as NULL so the time still fits
def places(sql: str) -> str:
    return f"'{{' || list_aggregate(list_transform({sql}, lambda v: coalesce(round(v, 4)::varchar, 'NULL')), 'string_agg', ',') || '}}'"


# a list as PostgreSQL reads it
def array(sql: str) -> str:
    return f"case when {sql} is not null then '{{' || array_to_string({sql}, ',') || '}}' end"


def group_of(tournament: str) -> tuple[str, str | None]:
    """GRID writes `event (stage: group)`, and repeats the stage when it has no groups. Gives `event (stage` and the group."""
    where, _, group = tournament.rstrip(") ").partition(": ")
    stage = where.rpartition("(")[2]
    return where, group if group and slug(group.replace("_", " ")) != slug(stage) else None


# events GRID wrote in two ways, or without their name: the first that fits, in this order
OLD_NAMES = {
    "VCT Masters - Group Stage 2023": "VALORANT Masters - Masters Tokyo",
    "VCT Masters": "VALORANT Masters",
}


class Stage:
    def __init__(self, only: str = "true", only_new: dict | None = None):
        """`only_new`: only new and changed matches are read (grid_open_access_data_loading.py); what it must know about the others comes from the database."""
        self.only, self.only_new, self.said = only, only_new, []
        self.db = duckdb.connect()
        self.db.execute(
            "set timezone = 'UTC'; set memory_limit = '2GB'; set threads = 3; set preserve_insertion_order = false"
        )
        self.db.execute(f"set temp_directory = '{WORK}/tmp'")
        self.db.execute(
            f"attach '{BUILD}' as b (read_only); attach '{WORK}/finals.duckdb' as f (read_only); attach '{WORK}/feed.duckdb' as e (read_only)"
        )
        # which of our numbers belongs to which GRID ID; new ones are saved together with the matches
        self.db.execute(
            "attach ':memory:' as ids; create table ids.ids (kind varchar, source varchar, id integer, primary key (kind, source)); create temp table saved_ids (kind varchar, source varchar, id integer)"
        )
        with tempfile.NamedTemporaryFile("w", dir=WORK, suffix=".csv") as f:
            f.write(psql("copy data_loading.grid_ids (kind, grid_id, id) to stdout csv"))
            f.flush()
            self.db.execute(
                f"insert into saved_ids select * from read_csv('{f.name}', header = false, columns = {{'kind': 'varchar', 'source': 'varchar', 'id': 'int'}}, auto_detect = false, delim = ',', quote = '\"', escape = '\"')"
            )
        self.db.execute("insert into ids.ids from saved_ids")
        raw = subprocess.run(
            ["zstd", "-dc", OPEN_ACCESS / TITLE / "catalog.json.zst"],
            capture_output=True,
            check=True,
        ).stdout
        self.catalog = {
            sid: s for sid, s in json.loads(raw)["series"].items() if s.get("tournament")
        }
        for s in self.catalog.values():
            for old, new in OLD_NAMES.items():
                s["tournament"]["name"] = s["tournament"]["name"].replace(old, new)

    def say(self, what: str) -> None:
        """For the screen and for the log of this update."""
        print(what)
        self.said.append(what)

    def q(self, sql: str) -> list[tuple]:
        return self.db.execute(sql).fetchall()

    def table(self, name: str, cols: str, rows: list[tuple]) -> None:
        self.db.execute(f"create or replace temp table {name} ({cols})")
        if rows:
            self.db.executemany(f"insert into {name} values ({','.join('?' * len(rows[0]))})", rows)

    def number(self, kind: str, select: str) -> None:
        """Gives every `key` of `select` one of our numbers. Keys of the same `grp` share one. Old keys keep theirs; when a group is split, one part does.
        Makes the table <kind>_id (src, id)."""
        self.db.execute(
            f"create or replace temp table k as select distinct key::varchar as key, grp::varchar as grp from ({select})"
        )
        self.db.execute(
            """create or replace temp table n as with o as (select k.grp, min(i.id) id, min(k.key) first from k left join ids.ids i on i.kind = $1 and i.source = k.key group by 1),
                g as (select grp, case when row_number() over (partition by id order by first) = 1 then id end id from o)
            select grp, coalesce(id, (select coalesce(max(id), 0) from ids.ids where kind = $1) + row_number() over (partition by id is null order by grp)) id from g""",
            [kind],
        )
        self.db.execute(
            "insert or replace into ids.ids select $1, k.key, n.id from k join n using (grp)",
            [kind],
        )
        self.db.execute(
            f"create or replace temp table {kind}_id as select k.key src, n.id::int id from k join n using (grp)"
        )

    def team_names(self, seen: list[tuple]) -> None:
        """One club can have two GRID IDs, one after the other. Two IDs that play at the same time are two squads, even with one name.
        `seen`: GRID's team, name, first and last day. Makes the table team_name (team, grp, name)."""
        squads, out = {}, []
        for team, name, first, last in sorted(seen, key=lambda x: (x[2], x[0])):
            key = slug(name) or name
            mine = squads.setdefault(key, [])  # one last day for each squad of this name
            n = next((i for i, until in enumerate(mine) if until < first), len(mine))
            mine[n : n + 1] = [last]
            out.append((team, f"{key} {n}" if n else key, name))
        self.table("team_name", "team varchar, grp varchar, name varchar", out)
        if self.only_new:
            names = {slug(n) for n in self.only_new["teams"].values()}
            for (name,) in self.q(
                "select name from team_name where team not in (select source from ids.ids where kind = 'team') order by 1"
            ):
                if slug(name) in names:
                    self.say(
                        f"NEW TEAM WITH A KNOWN NAME: {name}. Saved as another team; a full update decides if they are one"
                    )
            self.keep_known("team_name", "team")
            # every team we know: a planned match can be between any two of them
            self.table("known_team", "id int, name varchar", list(self.only_new["teams"].items()))
            self.db.execute(
                "insert into team_name select i.source, '#' || i.id, t.name from ids.ids i join known_team t using (id) where i.kind = 'team' and i.source not in (select team from team_name)"
            )

    def keep_known(self, table: str, kind: str) -> None:
        """When only new matches are read, one ID keeps its number and a new ID gets a new one: which IDs belong together needs all matches, so a full update decides that."""
        self.db.execute(
            f"update {table} set grp = coalesce((select '#' || i.id from ids.ids i where i.kind = '{kind}' and i.source = {table}.{kind}), '+' || {kind})"
        )

    def other_names(self, kind: str, select: str) -> None:
        """GRID IDs the reader joined with another one (`src`, `id`): the nightly loading meets them alone, so their number is kept too."""
        self.db.execute(
            f"insert or ignore into ids.ids select '{kind}', src, any_value(id) from ({select}) group by src having count(distinct id) = 1"
        )

    def same_players(self, select: str) -> None:
        """One player with two GRID IDs: the same name in the same team, never both in one game. Makes the table same (player, grp)."""
        self.db.execute(
            f"create or replace temp table seen as select distinct game, player, lower(name) as name, team from ({select}) where lower(name) <> 'stand-in'"
        )
        pairs = self.q("""select distinct a.player, b.player from seen a join seen b on a.name = b.name and a.team = b.team and a.player < b.player
            where not exists (select 1 from seen x join seen y on x.game = y.game where x.player = a.player and y.player = b.player) order by 1, 2""")
        first = {}
        for a, b in pairs:
            first[b] = first.get(a, a)
        self.table(
            "same",
            "player varchar, grp varchar",
            [
                (p, first.get(p, p))
                for (p,) in self.q(f"select distinct player from ({select}) order by 1")
            ],
        )
        if self.only_new:
            self.keep_known("same", "player")

    def final_players(self, select: str) -> None:
        """The final states may name a player by another GRID ID: then the champion or agent tells who it is, if only one fits.
        `select`: game, player, played. Makes the tables who (game, src, player) and final_player (game, id, j)."""
        self.db.execute(f"""create or replace temp table r_ as {select}; create or replace temp table f_ as select distinct game, player src, played from f.player_games where game in (select game from r_);
            create or replace temp table who as select f_.game, src, player from f_ join r_ on r_.game = f_.game and r_.player = src""")
        left = "(select * from f_ anti join who using (game, src)) f join (select * from r_ anti join who using (game, player)) r on r.game = f.game"
        by_pick = f"""insert into who select f.game, f.src, any_value(r.player) from {left} and lower(replace(r.played, '/', '')) = lower(replace(f.played, '/', '')) group by all having count(*) = 1"""
        # both teams with the same agent: the other games of the same two IDs tell who is who, and then the last one left fits
        by_habit = f"insert into who select f.game, f.src, r.player from {left} join (select src, any_value(player) player from who where src <> player group by 1 having count(distinct player) = 1) l on l.src = f.src and l.player = r.player"
        for step in (
            by_pick,
            by_habit,
            """insert into who select f.game, any_value(f.src), any_value(r.player) from """
            + left
            + " group by f.game having count(*) = 1",
        ):
            self.db.execute(step)
        self.other_names(
            "player", "select w.src, i.id from who w join player_id i on i.src = w.player"
        )
        self.db.execute("""create or replace temp table final_player as select x.game, i.id, x.numbers::json j
            from f.player_games x join who w on w.game = x.game and w.src = x.player join player_id i on i.src = w.player""")

    def final_teams(self, select: str) -> None:
        """The same for a team with two GRID IDs: the only team left is the other team. `select`: game, team. Makes final_team (game, team, numbers)."""
        self.db.execute(f"""create or replace temp table final_team as with r as ({select}), f as (select game, team, numbers from f.team_games where game in (select game from r))
            select *, team as src from f semi join r using (game, team)
            union all select r.game, r.team, any_value(f.numbers), any_value(f.team) from (select * from r anti join f using (game, team)) r join (select * from f anti join r using (game, team)) f on f.game = r.game group by all having count(*) = 1""")
        self.other_names(
            "team", "select f.src, i.id from final_team f join team_id i on i.src = f.team"
        )

    def new_names(self, known: str) -> None:
        """GRID renames things with a new patch (Atakhan had three names): says so at once, because the old name would silently count 0."""
        for name, n in self.q(
            f"select name, count(distinct game) from (select game, unnest(json_keys(numbers::json->'objectives')) as name from final_team) where not regexp_full_match(name, '{known}') group by 1"
        ):
            self.say(
                f"NEW NAME FROM GRID: {name}, in {n} games. It is kept in raw.team_games; add it to rows.py"
            )

    def starter_matches(self, known: set[str]) -> tuple[list[dict], dict[str, dict]]:
        """The games GRID marks as wrong, and all matches, from the lists of the hackathon files."""
        with open(STARTER / "meta/games.csv", encoding="utf-8") as f:
            wrong = [
                r
                for r in csv.DictReader(f)
                if r["title"] == TITLE
                and r["session_valid"] != "True"
                and r["series_id"] not in known
            ]
        with open(STARTER / TITLE / "series.csv", encoding="utf-8") as f:
            series = {r["series_id"]: r for r in csv.DictReader(f)}
        self.db.executemany(
            "insert or ignore into ids.ids values ('hackathon match', ?, 0)", [(x,) for x in series]
        )
        return wrong, series

    def not_counted(self, leagues: dict, scouted: str, near: str) -> None:
        """Matches without games here: planned ones, and played ones whose data GRID marks as wrong or never sent.
        Makes the tables planned and left_out (series, lg, event, stage, best_of, starts_at, a, b, score_a, score_b, reason): a and b are GRID's teams."""
        folder = OPEN_ACCESS / TITLE
        listed = json.loads((folder / "sync.json").read_text())["listed_at"]
        ours = {t for (t,) in self.q("select team from team_name")}
        # near: the hackathon teams and the teams they met
        if self.only_new:
            scouted, near = self.only_new["ours"], self.only_new["near"]
        else:
            scouted, near = ({t for (t,) in self.q(x)} for x in (scouted, near))
        known = {s for (s,) in self.q(f"select distinct {SERIES} from b.games")}
        league = lambda event: re.sub(r" 20\d\d( Season Finals)?$", "", event.split(" - ")[0])
        planned, left_out = [], {}
        for sid, s in self.catalog.items():
            where = group_of(s["tournament"]["name"])[0]
            event, _, stage = (
                where.rpartition(" (") if " (" in where else (where, "", None)
            )  # KeSPA Cup has no stages
            teams = [t["baseInfo"]["id"] for t in s.get("teams") or []]
            start = s["startTimeScheduled"]
            if (
                sid in known
                or len(teams) != 2
                or not ours.issuperset(teams)
                or league(event) not in leagues
            ):
                continue
            row = (
                sid,
                league(event),
                event,
                stage,
                int(m[0])
                if (m := re.search(r"[1-7]", (s.get("format") or {}).get("name") or ""))
                else None,
                start,
                *teams,
            )
            if (near if start >= SINCE else scouted).isdisjoint(teams):
                continue  # not a match we load: left out on purpose
            if start > listed:
                planned.append((*row, None, None, None))
                continue
            path = folder / "state" / f"{sid}.json.zst"
            state = (
                (
                    json.loads(
                        subprocess.run(
                            ["zstd", "-dc", path], capture_output=True, check=True
                        ).stdout
                    ).get("data")
                    or {}
                ).get("seriesState")
                if path.exists()
                else None
            )
            if any(
                f"{t['id']}-academy" in ours and t["name"].lower().endswith(" academy")
                for t in (state or {}).get("teams") or []
            ):
                continue  # 2GAME's academy of 2025 had the ID of today's main team (teams.py of Vantage); its matches with our teams are loaded
            score = {t["id"]: t["score"] for t in (state or {}).get("teams") or []}
            games = (state or {}).get("games") or []
            some = any(t.get("kills") for g in games for t in g["teams"])
            left_out[sid] = (
                *row,
                *(score.get(t) if some or any(score.values()) else None for t in teams),
                "no game data"
                if not some
                else "marked as wrong by GRID"
                if not state.get("valid")
                else "not finished"
                if not state.get("finished")
                else "missing here",
            )
        # the starter files say it in their own list; the nightly loading never touches a match that is in them
        wrong, series = [], {}
        if not self.only_new:
            wrong, series = self.starter_matches(known)
        for r in wrong:
            sid, teams, s = r["series_id"], (r["team1_id"], r["team2_id"]), series[r["series_id"]]
            if ours.issuperset(teams) and league(s["event"]) in leagues:
                won = {g["game_id"]: g["winner_team_id"] for g in wrong if g["series_id"] == sid}
                left_out[sid] = (
                    sid,
                    league(s["event"]),
                    s["event"],
                    s["stage"],
                    (left_out.get(sid) or [None] * 5)[4],
                    s["scheduled_start"],
                    *teams,
                    *(list(won.values()).count(t) for t in teams),
                    "marked as wrong by GRID",
                )
        cols = "series varchar, lg varchar, event varchar, stage varchar, best_of int, starts_at timestamptz, a varchar, b varchar, score_a int, score_b int, reason varchar"
        self.table("planned", cols, planned)
        self.table("left_out", cols, list(left_out.values()))

    def all_matches(self, played: str, winners: str) -> str:
        """`played`: the matches with games. `winners`: series and winning team, one row per game. Adds the score, and the matches of not_counted."""
        return f"""with won as (select m.id as mid, t.id as tid, count(*)::int n from ({winners}) w join match_id m on m.src = w.series join team_id t on t.src = w.team group by all)
            select p.*, 'played' as status, coalesce(a.n, 0) as team_1_score, coalesce(b.n, 0) as team_2_score, null::varchar as excluded_reason
              from ({played}) p left join won a on a.mid = p.id and a.tid = p.team_1_id left join won b on b.mid = p.id and b.tid = p.team_2_id
            union all select m.id, t.id, stage, group_name, best_of, starts_at, least(a.id, b.id), greatest(a.id, b.id), if(reason is null, 'planned', 'excluded'),
              if(a.id < b.id, score_a, score_b), if(a.id < b.id, score_b, score_a), reason from (from planned union all from left_out) p
            join match_id m on m.src = p.series join tournament_id t on t.src = p.event join team_id a on a.src = p.a join team_id b on b.src = p.b
            left join match_group mg on mg.src = p.series where a.id <> b.id"""

    def leagues(self, known: dict, new: tuple) -> dict:
        """`known`, plus every league we have not seen before under GRID's own name, so an update never waits for us."""
        found = [lg for (lg,) in self.q("select distinct lg from g order by 1") if lg not in known]
        for lg in found:
            self.say(
                f"NEW LEAGUE: {lg}. Saved as it is; add its tier and region to LEAGUES in rows.py"
            )
        return known | {lg: tuple(lg if x == "name" else x for x in new) for lg in found}

    def groups(self) -> None:
        """The group each match was played in. Makes the table match_group (src, group_name)."""
        found = {sid: group_of(s["tournament"]["name"])[1] for sid, s in self.catalog.items()}
        # starter matches that Open Access does not list: known when their stage has only one group
        stages: dict[str, set] = {}
        lists = (STARTER / "meta/tournaments.csv", STARTER / TITLE / "series.csv")
        tournaments, series = (
            [] if self.only_new else list(csv.DictReader(p.open(encoding="utf-8"))) for p in lists
        )
        for r in tournaments:
            if r["title"] == TITLE:
                where, group = group_of(r["tournament_name"])
                stages.setdefault(where, set()).add(group)
        for r in series:
            one = stages.get(f"{r['event']} ({r['stage']}", set())
            if r["series_id"] not in found and len(one) == 1:
                found[r["series_id"]] = next(iter(one))
        self.table(
            "match_group",
            "src varchar, group_name varchar",
            [(k, v) for k, v in found.items() if v],
        )

    def data(self, name: str) -> dict:
        return json.loads(
            (REPO / f"backend/src/val_scout/data/{name}.json").read_text(encoding="utf-8")
        )

    def team_rows(self, names: list[tuple], profiles: dict) -> list[dict]:
        """`names`: our number, name, scouted."""
        seen, out = {}, []
        for i, name, scouted in sorted(names):
            k = slug(name) or f"team-{i}"
            v = profiles.get(k, {})
            seen[k] = seen.get(k, 0) + 1
            out.append(
                dict(
                    id=i,
                    slug=k if seen[k] == 1 else f"{k}-{seen[k]}",
                    name=name,
                    short_name=v.get("tag") or name[:4].upper(),
                    country_code=v.get("country"),
                    region=v.get("region"),
                    main_colour=v.get("colour"),
                    is_tracked=scouted,
                )
            )
        return out

    def player_rows(self, names: list[tuple], profiles: dict) -> list[dict]:
        seen, out = {}, []
        for i, name in sorted(names):
            k = slug(name) or f"player-{i}"
            seen[k] = seen.get(k, 0) + 1
            v = profiles.get(name.lower(), {})
            out.append(
                dict(
                    id=i,
                    slug=k if seen[k] == 1 else f"{k}-{seen[k]}",
                    name=name,
                    country_code=v.get("country"),
                    region=v.get("region"),
                )
            )
        return out
