"""Vantage: which column of PostgreSQL comes from where.

To add a column: `uv run alembic revision -m "what it is"`, write the change in the new file, then add `... as <column>` to its table below.
The loader matches columns by name; the next update fills it for every game.
"""

import re

from config import SINCE
from stage import Stage, array, places, slug, OLD_NAMES
from val_scout.core.abilities import utility_class
from val_scout.core.agents import ROLE_OF
from val_scout.core.minimaps import MAP_ALIASES, MINIMAPS
from val_scout.core.weapons import TIERS

# GRID's league -> our name, tier as on Liquipedia, region (empty when it spans several)
LEAGUES = {
    "Champions": ("Champions", "S", None),
    "VALORANT Masters": ("Masters", "S", None),
    "VCT LOCK//IN": ("LOCK//IN", "S", None),
    "Game Changers Championship": ("Game Changers Championship", "S", None),
    "VCT Americas": ("VCT Americas", "S", None),
    "VCT EMEA": ("VCT EMEA", "S", "Europe"),
    "VCT Pacific": ("VCT Pacific", "S", "Asia-Pacific"),
    "VCT CN": ("VCT China", "S", "China"),
    "Challengers NA": ("Challengers North America", "B", "North America"),
    "Challengers BR": ("Challengers Brazil", "B", "Brazil"),
    "Challengers LATAM S": ("Challengers Latin America South", "B", "Latin America"),
    "Challengers Türkiye": ("Challengers Türkiye", "B", "Europe"),
    "Challengers EMEA": ("Challengers EMEA", "B", "Europe"),
    "Challengers DACH": ("Challengers DACH", "B", "Europe"),
    "Challengers France": ("Challengers France", "B", "Europe"),
    "Challengers Spain": ("Challengers Spain", "B", "Europe"),
    "Challengers North//East": ("Challengers North//East", "B", "Europe"),
    "Challengers SEA": ("Challengers Southeast Asia", "B", "Southeast Asia"),
    "Challengers KR": ("Challengers Korea", "B", "Korea"),
    "Challengers LATAM N": ("Challengers Latin America North", "B", "Latin America"),
    "Challengers LATAM": ("Challengers Latin America", "B", "Latin America"),
    "Challengers Ascension Pacific": ("Ascension Pacific", "A", "Asia-Pacific"),
    "Challengers Ascension Americas": ("Ascension Americas", "A", None),
    "Challengers Ascension EMEA": ("Ascension EMEA", "A", "Europe"),
    "EMEA Clash": ("EMEA Clash", "A", "Europe"),
    "Last Chance Qualifier EMEA": ("Last Chance Qualifier EMEA", "B", "Europe"),
    "Last Chance Qualifier Americas": ("Last Chance Qualifier Americas", "B", None),
    "Europe": ("Europe Qualifiers", "B", "Europe"),
    "Türkiye": ("Türkiye Qualifiers", "B", "Europe"),
    "Korea": ("Korea Qualifiers", "B", "Korea"),
    "Japan": ("Japan Qualifiers", "B", "Japan"),
    "All SEA": ("Southeast Asia Qualifiers", "B", "Southeast Asia"),
    "Pacific": ("Pacific Qualifiers", "B", "Asia-Pacific"),
    "Americas": ("Americas Qualifiers", "B", None),
    "Latin America": ("Latin America Qualifiers", "B", "Latin America"),
    "Game Changers NA": ("Game Changers North America", "B", "North America"),
    "Game Changers BR": ("Game Changers Brazil", "B", "Brazil"),
    "Game Changers LATAM": ("Game Changers Latin America", "B", "Latin America"),
    "Game Changers EMEA": ("Game Changers EMEA", "B", "Europe"),
    "Game Changers JPN": ("Game Changers Japan", "B", "Japan"),
    "Game Changers KR": ("Game Changers Korea", "B", "Korea"),
    "Game Changers SEA": ("Game Changers Southeast Asia", "B", "Southeast Asia"),
    "Game Changers Pacific": ("Game Changers Pacific", "B", "Asia-Pacific"),
    "Game Changers Oceania": ("Game Changers Oceania", "B", "Oceania"),
}
INTERNATIONAL = ("Champions", "Masters", "LOCK//IN", "Game Changers Championship")
MAP_CODES = {
    "port": "icebox",
    "foxtrot": "breeze",
    "canyon": "fracture",
    "bonsai": "split",
    "duality": "bind",
    "triad": "haven",
}  # Riot's names inside the game files of 2022
SLOTS = {
    "GRENADE": "grenade",
    "ABILITY_1": "ability 1",
    "ABILITY_2": "ability 2",
    "ULTIMATE": "ultimate",
    "PASSIVE": "passive",
}


def title(text: str) -> str:
    return " ".join(w[:1].upper() + w[1:] for w in text.split("-"))


def build(s: Stage) -> tuple[dict[str, list[dict]], dict[str, str]]:
    db, q = s.db, s.q

    # --- which games, and our own numbers ---
    db.execute(f"""create temp table g as select game_id game, series_id series, * exclude (game_id, series_id, map), lower(map) as map, source = 'grid' starter, split_part(event, ' - ', 1) lg
        from b.games where event not like 'GRID-TEST%' and started_at is not null and ({s.only})""")
    db.execute(
        "create or replace temp table g as select * replace (row_number() over (partition by series order by game_number) as game_number) from g"
    )  # a map played again keeps GRID's number, so 2, 3 is 1, 2
    for code, name in MAP_CODES.items():
        db.execute("update g set map = $2 where map = $1", [code, name])
    for old, new in OLD_NAMES.items():
        db.execute(
            "update g set event = replace(event, $1, $2), lg = replace(lg, $1, $2)", [old, new]
        )
    names = s.data("teams")["names"] | {
        "BBL": "BBL Esports",
        "Natus Vincere": "NAVI",
    }  # their names in 2022
    seen = [
        (t, names.get(n, n), women, first, last)
        for t, n, women, first, last in q("""select team, arg_max(name, day), bool_and(lg like 'Game Changers%'), min(day), max(day) from (
        select team1_id team, team1_name name, lg, started_at as day from g union all select team2_id, team2_name, lg, started_at from g) group by 1""")
    ]
    # GRID gives a club's main and Game Changers squads one name: then only the second one ends with GC
    both = {n for _, n, women, *_ in seen if women} & {n for _, n, women, *_ in seen if not women}
    s.team_names(
        [
            (t, n if n not in both else n.removesuffix(" GC") + " GC" * women, first, last)
            for t, n, women, first, last in seen
        ]
    )
    db.execute("""create temp table r as select g.game, g.starter, g.started_at, x.team_id team, x.player_id player, if(length(x.player_id) = 36, regexp_replace(x.player_name, '^[A-Za-z0-9]+ ', ''), x.player_name) as name, nullif(x.character_name, 'UNKNOWN') agent
        from b.rosters x join g on g.game = x.game_id where x.participation_status = 'active'""")
    # 2022 wrote "TL soulcas", under other IDs; 2023 lists some substitutes as if they played
    db.execute("""delete from r where agent is null and game in (select game from r group by 1 having count(*) > 10)
        and not exists (select 1 from f.player_games f where f.game = r.game and f.player = r.player)""")
    s.same_players("select game, player, name, team from r")
    # and the 2022 IDs belong to today's player of that name, when there is only one
    db.execute("""update same set grp = m.grp from (select o.player, any_value(s.grp) grp from r o join r n on lower(n.name) = lower(o.name) and length(n.player) < 36 join same s on s.player = n.player
        where length(o.player) = 36 group by 1 having count(distinct s.grp) = 1) m where same.player = m.player""")
    s.table("weapon_kind", "src varchar, kind varchar", [*TIERS.items(), ("melee", "melee")])
    s.table(
        "alias", "src varchar, map varchar", [*((m, m) for m in MINIMAPS), *MAP_ALIASES.items()]
    )
    db.execute("""create temp table ability as select src, mode(agent) agent, mode(slot) slot from (
        select ability src, agent, slot from b.casts where ability is not null
        union all select damage_source, null, null from b.damage_events where damage_source <> '' and damage_source not in (select src from weapon_kind)) group by 1""")
    s.number("team", "select team as key, grp from team_name")
    s.number("player", "select player as key, grp from same")
    leagues = s.leagues(LEAGUES, ("name", None, None))
    ours = "(select team1_id from g where starter union select team2_id from g where starter)"
    s.not_counted(
        leagues,
        ours,
        f"select unnest([team1_id, team2_id]) from g where started_at >= '{SINCE}' and (team1_id in {ours} or team2_id in {ours})",
    )
    s.number(
        "league",
        "select lg as key, lg as grp from g union select lg, lg from planned union select lg, lg from left_out",
    )
    s.number(
        "tournament",
        "select event as key, event as grp from g union select event, event from planned union select event, event from left_out",
    )
    s.number(
        "match",
        "select series as key, series as grp from g union select series, series from planned union select series, series from left_out",
    )
    s.number("game", "select game as key, game as grp from g")
    s.number(
        "map",
        "select map as key, map as grp from g union select a.map, a.map from b.vetoes v join g on g.series = v.series_id join alias a on a.src = lower(v.map)",
    )
    s.number("agent", f"select a as key, a as grp from (select unnest({sorted(ROLE_OF)}) a)")
    s.number("ability", "select src as key, src as grp from ability")
    s.number("weapon", "select src as key, src as grp from weapon_kind")

    s.groups()

    # --- lists ---
    lists: dict[str, list[dict]] = {}
    lists["teams"] = s.team_rows(
        q("""select i.id, arg_min(t.name, t.team), bool_or(t.team in (select team1_id from g where starter union select team2_id from g where starter))
        from team_name t join team_id i on i.src = t.team group by 1 order by 1"""),
        s.data("teams")["teams"],
    )
    lists["players"] = s.player_rows(
        q(
            "select i.id, coalesce(arg_max(r.name, r.started_at) filter (r.name <> 'Stand-in'), 'Stand-in') from r join player_id i on i.src = r.player group by 1"
        ),
        s.data("players")["players"],
    )
    lists["leagues"] = [
        dict(
            id=i,
            slug=slug(leagues[n][0]),
            name=leagues[n][0],
            region=leagues[n][2],
            is_international=leagues[n][0] in INTERNATIONAL,
        )
        for i, n in q("select id, src from league_id order by 1")
    ]
    lists["tournaments"] = []
    # the year in the name; without one, a season starts in November (the first qualifiers)
    for i, league, lg, event, season in q(
        "select t.id, l.id, g.lg, event, year(min(started_at) + interval 2 month) from (select lg, event, started_at from g union all select lg, event, starts_at from (from planned union all from left_out)) g join tournament_id t on t.src = event join league_id l on l.src = lg group by all order by 1"
    ):
        year = int(m[0]) if (m := re.search(r"\b20\d\d\b", event)) else season
        name = re.sub(r"\s*\b20\d\d\b", "", event.split(" - ", 1)[-1]).strip() or leagues[lg][0]
        lists["tournaments"].append(
            dict(
                id=i,
                league_id=league,
                slug=slug(f"{leagues[lg][0]} {'' if name == leagues[lg][0] else name} {year}"),
                name=name,
                year=year,
                tier=leagues[lg][1],
                tier_type="qualifier" if "Qualifier" in name else "main",
            )
        )
    lists["patches"] = [
        dict(id=a * 100 + b, major=a, minor=b, game_version=p, name=p)
        for (p,) in q("select distinct patch from g where patch is not null order by 1")
        for a, b in [map(int, p.split("."))]
    ]
    lists["maps"] = [
        dict(id=i, slug=n, name=MINIMAPS[n].name)
        for i, n in q("select id, src from map_id order by 1")
    ]
    lists["agents"] = [
        dict(id=i, slug=n, name="KAY/O" if n == "kayo" else title(n), role=ROLE_OF[n])
        for i, n in q("select id, src from agent_id order by 1")
    ]
    lists["abilities"] = [
        dict(
            id=i,
            agent_id=a,
            slug=n,
            name=title(n),
            slot=SLOTS.get(slot),
            kind=utility_class(n, slot),
        )
        for i, a, n, slot in q(
            "select i.id, a.id, x.src, x.slot from ability x join ability_id i on i.src = x.src left join agent_id a on a.src = replace(x.agent, '/', '') order by 1"
        )
    ]
    lists["weapons"] = [
        dict(id=i, slug=n, name=title(n), kind=k)
        for i, n, k in q(
            "select i.id, x.src, x.kind from weapon_kind x join weapon_id i on i.src = x.src order by 1"
        )
    ]

    # --- games and everything in them: one SELECT per table, columns by name ---
    s.table(
        "scale",
        "map varchar, xm double, ym double, xa double, ya double",
        [(k, m.x_mult, m.y_mult, m.x_add, m.y_add) for k, m in MINIMAPS.items()],
    )
    db.execute(
        "create temp table pos as select g.game, gi.id as game_id, g.starter, sc.* exclude (map) from g join game_id gi on gi.src = g.game join scale sc on sc.map = g.map"
    )
    # what each player fights with: the bought gun, else the pistol, else the knife
    db.execute("""create temp table main_weapon as select game_id, round, player_id, arg_max(i.id, p) id, arg_max(i.src, p) weapon
        from (select game_id, round, player_id, trim(unnest(split(items, ','))) item from b.loadouts) u join (select src, case kind when 'melee' then 0 when 'sidearm' then 1 else 2 end p from weapon_kind) k on k.src = u.item join weapon_id i on i.src = u.item group by 1, 2, 3""")
    # GRID names no weapon for a kill with an ability: the last damage before it tells which one
    db.execute("""create temp table killed_by as select k.game_id, k.round, k.t, k.victim_id, arg_max(d.damage_source, d.t) ability from b.kills k join b.damage_events d
        on d.game_id = k.game_id and d.round = k.round and d.victim_id = k.victim_id and d.attacker_id = k.killer_id and d.t between k.t - 0.5 and k.t + 0.05
        where k.weapon is null and d.damage_source not in ('', 'unknown') group by 1, 2, 3, 4""")
    db.execute("""create temp table last_hit as select k.game_id, k.round, k.t, k.victim_id, arg_max(d.body_part, d.t) = 'head' headshot from b.kills k join b.damage_events d
        on d.game_id = k.game_id and d.round = k.round and d.victim_id = k.victim_id and d.attacker_id = k.killer_id and d.damage_source = k.weapon and d.t between k.t - 0.5 and k.t + 0.05
        where k.weapon is not null group by 1, 2, 3, 4""")
    s.final_players("select game, player, agent as played from r")
    # deaths without an enemy killer, and players who came back
    db.execute("""create temp table came_and_went as select l.game as game_id, l.round, l.t, l.kind, coalesce(w.player, l.player) player, coalesce(v.player, l.by_player) by_player
        from e.life l left join who w on w.game = l.game and w.src = l.player left join who v on v.game = l.game and v.src = l.by_player""")
    s.final_teams("select game, team1_id team from g union all select game, team2_id from g")
    s.new_names(
        "plantBomb|captureUltimateOrb|(begin|stop)?[dD]efuseBomb|reachDefuseBombCheckpoint|explodeBomb"
    )
    G = "join pos on pos.game = x.game_id"
    team = lambda col="team_id", t="ti": f"join team_id {t} on {t}.src = x.{col}"
    player = lambda col="player_id", p="pi": f"join player_id {p} on {p}.src = x.{col}"

    # places on the minimap image, 0 to 1 from the top left; the game's own x runs up the image
    # far outside is where the game parks dead players: then the place is not known
    def place(x: str, y: str, to: str) -> str:
        u, v = f"x.{y} * pos.xm + pos.xa", f"x.{x} * pos.ym + pos.ya"
        seen = f"{u} between -0.05 and 1.05 and {v} between -0.05 and 1.05"
        return f"case when {seen} then ({u})::real end as {to}x, case when {seen} then ({v})::real end as {to}y"

    final = lambda n: f"(j->>'{n}')::int"
    goal = lambda n: f"case when j is not null then coalesce((j->'objectives'->>'{n}')::int, 0) end"
    totals = f"""{final("kills")} as kills, {final("deaths")} as deaths, {final("killAssistsGiven")} as assists, {final("headshots")} as head_hits,
              {goal("plantBomb")} as plants, {goal("defuseBomb")} as defuses, {goal("captureUltimateOrb")} as orbs, {final("damageDealt")} as damage_dealt, {final("damageTaken")} as damage_taken"""

    # one table of events: numbered inside each game, in the order of time
    def events(select: str) -> str:
        cols = [
            c[0]
            for c in db.execute(f"select * from ({select}) limit 0").description
            if c[0] != "game_id"
        ]
        order = "round_number, happened_at, " + ", ".join(
            c for c in cols if c not in ("round_number", "happened_at")
        )
        return f"select game_id, (row_number() over (partition by game_id order by {order}))::int as event_number, {', '.join(cols)} from ({select})"

    sec = "x.round as round_number, round(x.t, 2)::real as happened_at"
    tables = {
        "matches": s.all_matches(
            """select distinct on (m.id) m.id as id, t.id as tournament_id, x.stage as stage, mg.group_name, replace(f.best_of, 'best-of-', '')::int as best_of,
              min(x.started_at) over (partition by x.series) as started_at, least(a.id, b.id) as team_1_id, greatest(a.id, b.id) as team_2_id
            from g x join match_id m on m.src = x.series join tournament_id t on t.src = x.event join team_id a on a.src = x.team1_id join team_id b on b.src = x.team2_id
            left join f.files f on f.sid = x.series left join match_group mg on mg.src = x.series order by m.id, x.game_number""",
            "select series, winner_team_id as team from g",
        ),
        "veto_steps": """select m.id as match_id, x.seq as step_number, x.action as kind, t.id as team_id, mi.id as map_id, st.id as side_chosen_by_team_id, c.side as chosen_side from b.vetoes x join match_id m on m.src = x.series_id semi join g on g.series = x.series_id
            join alias a on a.src = lower(x.map) join map_id mi on mi.src = a.map left join team_id t on t.src = x.team_id
            left join (select c.series_id, a.map, arg_max(c.team_id, c.seq) team_id, arg_max(c.side, c.seq) side from b.side_choices c join alias a on a.src = lower(c.map) group by all) c on c.series_id = x.series_id and c.map = a.map left join team_id st on st.src = c.team_id""",
        "games": """select gi.id as id, m.id as match_id, x.game_number, split_part(x.patch, '.', 1)::int * 100 + split_part(x.patch, '.', 2)::int as patch_id, x.started_at,
              t.seconds as duration_seconds, case when x.starter then 'hackathon' else 'open access' end as source, mi.id as map_id
            from g x join game_id gi on gi.src = x.game join match_id m on m.src = x.series join map_id mi on mi.src = x.map
            left join (select game_id, round(sum(freeze_seconds + end_seconds))::int as seconds from b.round_times group by 1) t on t.game_id = x.game""",
        "team_games": f"""with x as (select game as game_id, series, team1_id team, team2_id opp, team1_side side, team1_score score, winner_team_id w from g
                union all select game, series, team2_id, team1_id, team2_side, team2_score, winner_team_id from g)
            select pos.game_id as game_id, ti.id as team_id, o.id as opponent_id, nullif(x.side, 'none') as start_side, x.w = x.team as is_winner, x.score as rounds_won, {totals}
            from x {G} {team("team")} join team_id o on o.src = x.opp left join (select game, team, numbers::json j from final_team) z on z.game = x.game_id and z.team = x.team""",
        "player_games": f"""select pos.game_id as game_id, pi.id as player_id, ti.id as team_id, a.id as agent_id, {totals}
            from (select game as game_id, * exclude (game) from r) x {G} {team("team")} {player("player")} left join agent_id a on a.src = replace(x.agent, '/', '')
            left join final_player z on z.game = x.game_id and z.id = pi.id""",
        "assist_pairs": """select gi.id as game_id, k.id as killer_id, h.id as assister_id, sum(z.assists)::int as kills from f.helped z join who a on a.game = z.game and a.src = z.player join who c on c.game = z.game and c.src = z.helper
            join game_id gi on gi.src = z.game join player_id k on k.src = a.player join player_id h on h.src = c.player group by all""",
        "rounds": f"""select any_value(pos.game_id) as game_id, x.round as round_number, case any_value(x.win_type) when 'opponentEliminated' then 'elimination' when 'bombDefused' then 'defuse' when 'bombExploded' then 'explosion' when 'timeExpired' then 'time' end as win_type,
              case when any_value(pos.starter) then coalesce(bool_or(p.round is not null), false) end as is_after_timeout, any_value(t.freeze_seconds) as buy_phase_seconds, any_value(t.live_seconds) as decided_at, any_value(t.end_seconds) as ended_at
            from b.rounds x {G} left join b.round_times t on t.game_id = x.game_id and t.round = x.round left join b.timeouts p on p.game_id = x.game_id and p.round = x.round group by x.game_id, x.round""",
        "team_rounds": f"""select pos.game_id as game_id, x.round as round_number, ti.id as team_id, nullif(x.side, 'none') as side, case when bool_or(x.won) over (partition by x.game_id, x.round) then x.won end as is_winner,
              l.loadout as loadout_value, l.buy as buy_type, mw.weapons from b.rounds x {G} {team()} left join b.team_round l on l.game_id = x.game_id and l.round = x.round and l.team_id = x.team_id and l.source = 'grid'
            left join (select m.game_id, m.round, r.team, '{{' || string_agg(m.weapon, ',' order by m.weapon) || '}}' weapons from main_weapon m join r on r.game = m.game_id and r.player = m.player_id group by all) mw on mw.game_id = x.game_id and mw.round = x.round and mw.team = x.team_id""",
        "player_rounds": f"""select pos.game_id as game_id, x.round as round_number, pi.id as player_id, ti.id as team_id, {final("kills")} as kills, {final("deaths")} as deaths, {final("killAssistsGiven")} as assists, {final("headshots")} as head_hits,
              (j->>'alive')::boolean as has_survived, (j->'objectives'->>'plantBomb') is not null as has_planted, (j->'objectives'->>'defuseBomb') is not null as has_defused, {goal("captureUltimateOrb")} as orbs,
              nullif((j->'weaponKills')::varchar, '{{}}') as weapon_kills, (j->>'firstKill')::boolean as has_first_kill, {final("damageDealt")} as damage_dealt, {final("damageTaken")} as damage_taken,
              l.loadout as loadout_value, l.money as credits_left, {array("split(nullif(l.items, ''), ',')")} as loadout_items, l.op_source as operator_origin, l.ult as has_used_ultimate, {array("split(nullif(l.unused, ''), ',')")} as unused_abilities, w.id as weapon_id
            from (select w.game as game_id, y.round, w.player as player_id, y.numbers::json j from f.player_rounds y join who w on w.game = y.game and w.src = y.player) x {G} {player()}
            join r on r.game = x.game_id and r.player = x.player_id join team_id ti on ti.src = r.team
            semi join b.rounds b on b.game_id = x.game_id and b.round = x.round
            left join b.loadouts l on l.game_id = x.game_id and l.round = x.round and l.player_id = x.player_id
            left join main_weapon w on w.game_id = x.game_id and w.round = x.round and w.player_id = x.player_id""",
        "events.kills": events(f"""select pos.game_id as game_id, {sec}, k.id as killer_id, v.id as victim_id, kt.id as killer_team_id, vt.id as victim_team_id, w.id as weapon_id, {place("kx", "ky", "killer_")}, {place("vx", "vy", "victim_")},
              '{{' || coalesce((select string_agg(h.id::varchar, ',' order by h.id) from player_id h where list_contains(split(d.helpers, ','), h.src)), '') || '}}' as assister_ids, ka.id as ability_id, lh.headshot as is_headshot
            from b.kills x {G} left join killed_by kb on kb.game_id = x.game_id and kb.round = x.round and kb.t = x.t and kb.victim_id = x.victim_id left join ability_id ka on ka.src = kb.ability
            left join last_hit lh on lh.game_id = x.game_id and lh.round = x.round and lh.t = x.t and lh.victim_id = x.victim_id left join (select game, round, t, victim, any_value(helpers) helpers from (select k.* exclude (victim), coalesce(w.player, k.victim) as victim from e.kills k left join who w on w.game = k.game and w.src = k.victim) group by all) d on d.game = x.game_id and d.round = x.round and d.t = x.t and d.victim = x.victim_id {player("killer_id", "k")} {player("victim_id", "v")} {team("killer_team", "kt")} {team("victim_team", "vt")} left join weapon_id w on w.src = x.weapon"""),
        "events.damage": events(f"""select pos.game_id as game_id, {sec}, k.id as attacker_id, v.id as victim_id, kt.id as attacker_team_id, w.id as weapon_id, a.id as ability_id, x.amount,
              case x.body_part when 'general' then 'other' else x.body_part end as body_part, {place("ax", "ay", "attacker_")}, {place("vx", "vy", "victim_")}
            from b.damage_events x {G} {player("attacker_id", "k")} {player("victim_id", "v")} {team("attacker_team", "kt")} left join weapon_id w on w.src = x.damage_source left join ability_id a on a.src = x.damage_source"""),
        "events.casts": events(f"""select pos.game_id as game_id, {sec}, pi.id as player_id, ti.id as team_id, a.id as ability_id, {place("x", "y", "")},
              round(x.vy, 3)::real as look_x, round(-x.vx, 3)::real as look_y, round(x.vz, 3)::real as look_z from b.casts x {G} {player()} {team()} join ability_id a on a.src = x.ability"""),
        "events.spike": events(f"""select pos.game_id as game_id, {sec}, pi.id as player_id, ti.id as team_id, x.action as kind, {place("x", "y", "")}, x.attackers_far as attackers_far_away
            from (select game_id, round, t, player_id, team_id, action, x, y, null::int attackers_far from b.spike_events
              union all select game_id, round, t, player_id, team_id, if(step = 'finish', 'defuse', 'defuse ' || step), x, y, null from b.defuses
              union all select game_id, round, t, player_id, team_id, 'plant', x, y, attackers_far from b.plants) x {G} left join player_id pi on pi.src = x.player_id {team()}"""),
        "events.orbs": events(
            f"select pos.game_id as game_id, {sec}, pi.id as player_id, ti.id as team_id, {place('x', 'y', '')} from b.orb_captures x {G} {player()} {team()}"
        ),
        "events.other_deaths": events(f"""select pos.game_id as game_id, {sec}, v.id as victim_id, k.id as killer_id,
              case when x.kind = 'team kill' then 'teammate' when r.win_type = 'bombExploded' and x.t >= r.decided - 0.5 then 'spike' else 'self' end as cause
            from came_and_went x {G} {player("player", "v")} left join player_id k on k.src = x.by_player
            join (select r.game_id, r.round, any_value(r.win_type) win_type, any_value(c.live_seconds) decided from b.rounds r left join b.round_times c on c.game_id = r.game_id and c.round = r.round group by all) r on r.game_id = x.game_id and r.round = x.round
            where x.kind in ('own death', 'team kill')"""),
        "events.revives": events(f"""select pos.game_id as game_id, {sec}, pi.id as player_id, h.id as reviver_id
            from came_and_went x {G} {player("player")} join player_id h on h.src = coalesce(x.by_player, x.player)
            semi join b.rounds r on r.game_id = x.game_id and r.round = x.round where x.kind in ('revived', 'self revived')"""),
        "events.movement": f"""select pos.game_id as game_id, pi.id as player_id, x.part as round_number, ti.id as team_id, {places("list_transform(spots, lambda p: p.u)")} as xs, {places("list_transform(spots, lambda p: p.v)")} as ys, mw.id as weapon_id, b.side
            from (select x.*, list_transform(list_transform(list_zip(x.xs::double[], x.ys::double[]), lambda p: {{'u': p[2] * pos.xm + pos.xa, 'v': p[1] * pos.ym + pos.ya}}),
                lambda p: case when p.u between -0.05 and 1.05 and p.v between -0.05 and 1.05 then p end) spots from (select m.* exclude (player), coalesce(w.player, m.player) player, m.game as game_id from e.movement m left join who w on w.game = m.game and w.src = m.player) x {G}) x
            {G} {player("player")} join r on r.game = x.game_id and r.player = x.player join b.rounds b on b.game_id = x.game_id and b.round = x.part and b.team_id = r.team join team_id ti on ti.src = r.team
            left join main_weapon mw on mw.game_id = x.game_id and mw.round = x.part and mw.player_id = x.player""",
        "raw.team_games": f"select pos.game_id as game_id, ti.id as team_id, x.numbers as stats from (select game as game_id, * exclude (game) from final_team) x {G} {team('team')}",
        "raw.player_games": f"select pos.game_id as game_id, pi.id as player_id, z.j::varchar as stats from (select game as game_id, * exclude (game) from r) x {G} {player('player')} join final_player z on z.game = x.game_id and z.id = pi.id",
    }
    return lists, tables
