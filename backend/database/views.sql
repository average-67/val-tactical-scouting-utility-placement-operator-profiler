-- Views hold no data. They are dropped and made again on every update, so this file can be edited freely.
-- "left join" on purpose: PostgreSQL then skips every list a question does not use.

-- How much a team spent, from the worth of what it carries.
create or replace function buy_type(round_number smallint, loadout_value int) returns buy_type language sql immutable return
  case when loadout_value is null then null when round_number in (1, 13) then 'pistol'::buy_type when loadout_value < 10000 then 'eco'::buy_type when loadout_value < 20000 then 'half'::buy_type else 'full'::buy_type end;

-- Each game with everything you can filter by.
create view game_info as
select g.id game_id, g.match_id, g.game_number, g.started_at, g.duration_seconds, g.source, g.has_timeline, g.map_id, mp.name map,
  g.patch_id, p.name patch, m.stage, m.group_name, m.best_of, m.tournament_id, t.name tournament, t.year, t.tier, t.tier_type,
  t.league_id, l.name league, l.is_international
from games g left join maps mp on mp.id = g.map_id left join patches p on p.id = g.patch_id left join matches m on m.id = g.match_id
left join tournaments t on t.id = m.tournament_id left join leagues l on l.id = t.league_id;

-- One team in one game with all its numbers and all filters. Every team metric starts here.
create view team_game_facts as
select tg.*, s.kills, s.deaths, s.assists, s.head_hits, s.damage_dealt, s.damage_taken, t.name team, o.name opponent,
  i.match_id, i.game_number, i.started_at, i.duration_seconds, i.source, i.has_timeline, i.map_id, i.map, i.patch_id, i.patch, i.stage, i.group_name, i.best_of,
  i.tournament_id, i.tournament, i.year, i.tier, i.tier_type, i.league_id, i.league, i.is_international
from team_games tg left join game_info i on i.game_id = tg.game_id
left join lateral (select sum(kills)::int kills, sum(deaths)::int deaths, sum(assists)::int assists, sum(head_hits)::int head_hits, sum(damage_dealt)::int damage_dealt, sum(damage_taken)::int damage_taken
  from player_games p where p.game_id = tg.game_id and p.team_id = tg.team_id) s on true
left join teams t on t.id = tg.team_id left join teams o on o.id = tg.opponent_id;

-- One player in one game with all numbers and all filters. Every player metric starts here.
create view player_game_facts as
select pg.*, p.name player, a.name agent, a.role, t.name team, o.name opponent, tg.opponent_id, tg.start_side, tg.is_winner, 
  (select sum(m.kills)::int from player_games m where m.game_id = pg.game_id and m.team_id = pg.team_id) team_kills,
  i.match_id, i.game_number, i.started_at, i.duration_seconds, i.source, i.has_timeline, i.map_id, i.map, i.patch_id, i.patch, i.stage, i.group_name, i.best_of,
  i.tournament_id, i.tournament, i.year, i.tier, i.tier_type, i.league_id, i.league, i.is_international
from player_games pg left join team_games tg on tg.game_id = pg.game_id and tg.team_id = pg.team_id
left join game_info i on i.game_id = pg.game_id left join players p on p.id = pg.player_id left join agents a on a.id = pg.agent_id
left join teams t on t.id = pg.team_id left join teams o on o.id = tg.opponent_id;

-- One team in one round, with what it spent and how the round went. A buy: pistol = rounds 1 and 13, eco = worth less than 10,000 credits, half = less than 20,000, full = the rest.
create view team_round_facts as
select tr.*, r.win_type, r.is_after_timeout, r.decided_at, l.loadout_value, buy_type(tr.round_number, l.loadout_value) buy_type, ol.loadout_value opponent_loadout_value, buy_type(tr.round_number, ol.loadout_value) opponent_buy_type,
  (select array_agg(w.slug order by w.slug) from player_rounds p join weapons w on w.id = coalesce(p.primary_weapon_id, p.sidearm_id) where p.game_id = tr.game_id and p.round_number = tr.round_number and p.team_id = tr.team_id) weapons,
  pl.happened_at planted_at, pl.x plant_x, pl.y plant_y, pl.round_number is not null has_plant
from team_rounds tr left join rounds r on r.game_id = tr.game_id and r.round_number = tr.round_number
left join lateral (select sum(p.loadout_value)::int loadout_value from player_rounds p where p.game_id = tr.game_id and p.round_number = tr.round_number and p.team_id = tr.team_id and p.loadout_value is not null) l on true
left join lateral (select sum(p.loadout_value)::int loadout_value from player_rounds p where p.game_id = tr.game_id and p.round_number = tr.round_number and p.team_id <> tr.team_id and p.loadout_value is not null) ol on true
left join events.spike pl on pl.game_id = tr.game_id and pl.round_number = tr.round_number and pl.action = 'planted';

-- One player in one round, with side, result, the gun and where it came from.
-- weapon: the big gun, else the pistol. weapon_origin, only for big guns: kept = from the round before; bought = paid by the player; passed = a teammate kept it and gave it away; dropped = a teammate bought it.
create view player_round_facts as
select pr.*, tr.side, tr.is_winner is_round_winner, w.id weapon_id, w.slug weapon, w.kind weapon_kind, pr.credits_before_buy - pr.credits_after_buy credits_spent,
  case when pr.primary_weapon_id is null then null when pr.credits_before_buy is null then 'unclear' when pr.kept_weapon_id = w.id then 'kept' when pr.credits_before_buy - pr.credits_after_buy >= w.price then 'bought'
    when exists (select from player_rounds m where m.game_id = pr.game_id and m.round_number = pr.round_number and m.team_id = pr.team_id and m.kept_weapon_id = w.id and m.primary_weapon_id is distinct from w.id) then 'passed'
    when exists (select from player_rounds m where m.game_id = pr.game_id and m.round_number = pr.round_number and m.team_id = pr.team_id and m.player_id <> pr.player_id
      and m.credits_before_buy - m.credits_after_buy >= w.price * case when m.primary_weapon_id = w.id then 2 else 1 end) then 'dropped'
    else 'unclear' end::weapon_origin weapon_origin
from player_rounds pr left join team_rounds tr on tr.game_id = pr.game_id and tr.round_number = pr.round_number and tr.team_id = pr.team_id
left join weapons w on w.id = coalesce(pr.primary_weapon_id, pr.sidearm_id);

-- One plant with how it went on. attackers_far_away: teammates of the planter still alive and more than 15 metres away, from their places at most 1 second before or after.
create view plant_facts as
select s.game_id, s.round_number, s.team_id, s.player_id, s.happened_at, s.x, s.y, tr.is_winner is_round_winner,
  (select count(m.xs[round(s.happened_at / 2)::int + 1]) from events.movement m where m.game_id = s.game_id and m.round_number = s.round_number and m.team_id = s.team_id)::smallint attackers_alive,
  (select count(*) from events.movement m where m.game_id = s.game_id and m.round_number = s.round_number and m.team_id = s.team_id
    and sqrt((m.xs[round(s.happened_at / 2)::int + 1] - s.x) ^ 2 + (m.ys[round(s.happened_at / 2)::int + 1] - s.y) ^ 2) * mp.metres_wide > 15)::smallint attackers_far_away
from events.spike s join games g on g.id = s.game_id join maps mp on mp.id = g.map_id
left join team_rounds tr on tr.game_id = s.game_id and tr.round_number = s.round_number and tr.team_id = s.team_id where s.action = 'planted';

-- One step of choosing the maps, with names. After a pick the other team chooses its side: chosen_side is the side it started on. Empty: a ban, a map that was not played, or the decider (GRID does not say who chose).
create view veto_facts as
select v.*, t.name team, mp.name map, g.id game_id, o.team_id side_chosen_by_team_id, o.start_side chosen_side
from veto_steps v join maps mp on mp.id = v.map_id left join teams t on t.id = v.team_id left join games g on g.match_id = v.match_id and g.map_id = v.map_id and v.action <> 'ban'
left join team_games o on v.action = 'pick' and o.game_id = g.id and o.team_id <> v.team_id;

-- One kill with the side, the weapon and the state of the round.
create view kill_facts as
select k.*, tr.side, tr.is_winner is_round_winner, w.slug weapon, w.kind weapon_kind, a.slug ability
from events.kills k left join team_rounds tr on tr.game_id = k.game_id and tr.round_number = k.round_number and tr.team_id = k.killer_team_id left join weapons w on w.id = k.weapon_id left join abilities a on a.id = k.ability_id;

-- Kills of one player with one weapon in one round, both sources. Sum them for a map, a year, a side.
create view player_weapons as
select k.*, r.team_id, w.slug weapon, w.kind weapon_kind
from player_round_weapons k join player_rounds r using (game_id, round_number, player_id) join weapons w on w.id = k.weapon_id;

-- One use of an ability with the side.
create view cast_facts as
select c.*, tr.side, tr.is_winner is_round_winner, a.slug ability, a.kind ability_kind, a.slot
from events.casts c left join team_rounds tr on tr.game_id = c.game_id and tr.round_number = c.round_number and tr.team_id = c.team_id left join abilities a on a.id = c.ability_id;

-- Which players a team had, and when.
create view rosters as
select pg.team_id, pg.player_id, count(*) games, min(g.started_at)::date first_game, max(g.started_at)::date last_game
from player_games pg join games g on g.id = pg.game_id group by 1, 2;

-- Each player with the team of the latest game.
create view player_list as
select distinct on (p.id) p.*, pg.team_id, t.name team, g.started_at::date last_game
from players p join player_games pg on pg.player_id = p.id join games g on g.id = pg.game_id join teams t on t.id = pg.team_id
order by p.id, g.started_at desc;

-- Everything with a place on the minimap in one list: filter by kind, weapon, ability, player, side.
create view map_places as
select x.*, tr.side, w.slug weapon, w.kind weapon_kind, a.slug ability, a.kind ability_kind from (
  select 'kill' kind, game_id, killer_team_id team_id, killer_id player_id, round_number, happened_at, victim_x x, victim_y y, weapon_id, ability_id from events.kills
  union all select 'kill from', game_id, killer_team_id, killer_id, round_number, happened_at, killer_x, killer_y, weapon_id, ability_id from events.kills
  union all select 'death', game_id, victim_team_id, victim_id, round_number, happened_at, victim_x, victim_y, weapon_id, ability_id from events.kills
  union all select 'orb', game_id, team_id, player_id, round_number, happened_at, x, y, null, null from events.orbs
  union all select 'spike ' || action, game_id, team_id, player_id, round_number, happened_at, x, y, null, null from events.spike
  union all select 'cast', game_id, team_id, player_id, round_number, happened_at, x, y, null, ability_id from events.casts) x
left join team_rounds tr on tr.game_id = x.game_id and tr.round_number = x.round_number and tr.team_id = x.team_id left join weapons w on w.id = x.weapon_id left join abilities a on a.id = x.ability_id;

-- Where every player was, one row per place, every 2 seconds from the end of the buy phase, with the gun of the round.
-- Dead or unknown moments have no row. Filter by weapon, weapon_kind (snipers: weapon_kind = 'sniper'), side, happened_at, player.
create view movement_points as
select m.game_id, m.round_number, m.team_id, m.player_id, (p.i::int - 1) * 2 happened_at, p.x, p.y, tr.side, tr.is_winner is_round_winner, w.slug weapon, w.kind weapon_kind
from events.movement m cross join lateral unnest(m.xs, m.ys) with ordinality p(x, y, i)
left join team_rounds tr on tr.game_id = m.game_id and tr.round_number = m.round_number and tr.team_id = m.team_id
left join player_rounds pr on pr.game_id = m.game_id and pr.round_number = m.round_number and pr.player_id = m.player_id left join weapons w on w.id = coalesce(pr.primary_weapon_id, pr.sidearm_id) where p.x is not null;

-- Where everyone alive was at 20, 40, 60 and 100 seconds. Reads one place of each list, so it is much faster than movement_points.
create view round_positions as
select m.game_id, m.round_number, m.team_id, m.player_id, k.mark happened_at, m.xs[k.mark / 2 + 1] x, m.ys[k.mark / 2 + 1] y, tr.side, tr.is_winner is_round_winner
from events.movement m cross join (values (20), (40), (60), (100)) k(mark)
left join team_rounds tr on tr.game_id = m.game_id and tr.round_number = m.round_number and tr.team_id = m.team_id where m.xs[k.mark / 2 + 1] is not null;

-- Each team with its latest five players.
create view team_list as
select t.*, x.started_at::date last_game, x.league, x.players
from teams t join lateral (
  select i.started_at, i.league, array(select pl.name from player_games pg join players pl on pl.id = pg.player_id
    where pg.game_id = tg.game_id and pg.team_id = t.id order by pl.name) players
  from team_games tg join game_info i on i.game_id = tg.game_id where tg.team_id = t.id order by i.started_at desc limit 1) x on true;

-- Each tournament with its dates and size, from our games.
create view tournament_list as
select t.*, l.name league, min(g.started_at)::date first_game, max(g.started_at)::date last_game, count(distinct m.id) matches, count(g.id) games
from tournaments t join leagues l on l.id = t.league_id join matches m on m.tournament_id = t.id join games g on g.match_id = m.id
group by t.id, l.name;

-- Every match with names: planned, played and excluded ones. Filter by status.
create view match_list as
select m.id match_id, m.status, m.started_at, l.name league, t.name tournament, t.year, m.stage, m.group_name, m.best_of, m.team_1_id, a.name team_1, m.team_1_score, m.team_2_score, m.team_2_id, b.name team_2, m.excluded_reason
from matches m join tournaments t on t.id = m.tournament_id join leagues l on l.id = t.league_id join teams a on a.id = m.team_1_id join teams b on b.id = m.team_2_id;

-- Who helped whom, with names. Sum kills for a pair, a team, a year.
create view assist_pair_facts as
select h.*, pg.team_id, a.name killer, b.name assister
from assist_pairs h join player_games pg on pg.game_id = h.game_id and pg.player_id = h.killer_id join players a on a.id = h.killer_id join players b on b.id = h.assister_id;
