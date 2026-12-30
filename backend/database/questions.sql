-- What a team page asks, one question per widget. :team and :year are filled in; year 0 means all years.

-- name: Overview
select count(*) maps, count(*) filter (where is_winner) wins, sum(rounds_won) rounds_won, sum(kills) kills, sum(deaths) deaths, round(avg(head_hits), 1) head_hits, sum(plants) plants, sum(defuses) defuses
from team_game_facts where team = :team and (:year = 0 or year = :year);

-- name: Latest maps
select started_at::date as day, league, tournament, opponent, map, is_winner, rounds_won, patch, kills, deaths from team_game_facts
where team = :team and (:year = 0 or year = :year) order by started_at desc limit 20;

-- name: Maps and sides
select f.map, r.side, count(distinct f.game_id) maps, count(*) rounds, count(*) filter (where r.is_winner) won from team_game_facts f
join team_rounds r on r.game_id = f.game_id and r.team_id = f.team_id where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2 order by rounds desc;

-- name: Map bans and picks
select mp.name map, v.kind, v.step_number, count(*) times from teams t join veto_steps v on v.team_id = t.id join maps mp on mp.id = v.map_id
join matches m on m.id = v.match_id join tournaments tr on tr.id = m.tournament_id where t.name = :team and (:year = 0 or tr.year = :year) group by 1, 2, 3 order by times desc;

-- name: Players and agents
select player, agent, role, count(*) maps, count(*) filter (where is_winner) wins, sum(kills) kills, sum(deaths) deaths, sum(assists) assists, sum(head_hits) head_hits, sum(damage_dealt) damage
from player_game_facts where team = :team and (:year = 0 or year = :year) group by 1, 2, 3 order by maps desc;

-- name: Agent line-ups by map
select map, line_up, count(*) maps, count(*) filter (where is_winner) wins from (select f.map, f.game_id, f.is_winner, string_agg(f.agent, ', ' order by f.agent) line_up
from player_game_facts f where team = :team and (:year = 0 or year = :year) group by 1, 2, 3) x group by 1, 2 order by maps desc limit 30;

-- name: Money: how each buy goes
select r.side, r.buy_type, o.buy_type opponent_buy_type, count(*) rounds, count(*) filter (where r.is_winner) won from team_game_facts f join team_rounds r on r.game_id = f.game_id and r.team_id = f.team_id
join team_rounds o on o.game_id = r.game_id and o.round_number = r.round_number and o.team_id = f.opponent_id where f.team = :team and (:year = 0 or f.year = :year) and r.buy_type is not null group by 1, 2, 3 order by rounds desc;

-- name: First kills
select f.player, r.side, count(*) rounds, count(*) filter (where r.has_first_kill) first_kills, count(*) filter (where r.has_first_kill and r.is_round_winner) then_won
from player_game_facts f join player_round_facts r on r.game_id = f.game_id and r.player_id = f.player_id where f.team = :team and (:year = 0 or f.year = :year) and r.has_first_kill is not null group by 1, 2 order by first_kills desc;

-- name: Kills and deaths by moment of the round
select r.side, least(floor(k.happened_at / 10) * 10, 100) from_second, count(*) filter (where k.killer_team_id = f.team_id) kills, count(*) filter (where k.victim_team_id = f.team_id) deaths, count(distinct f.game_id) maps
from team_game_facts f join events.kills k on k.game_id = f.game_id and k.happened_at >= 0 join team_rounds r on r.game_id = k.game_id and r.round_number = k.round_number and r.team_id = f.team_id
where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2 order by 1, 2;

-- name: Plants on the minimap
select f.map, floor(p.x * 40) square_x, floor(p.y * 40) square_y, count(*) plants, count(*) filter (where r.is_winner) won, round(avg(p.happened_at)::numeric, 1) happened_at
from team_game_facts f join events.spike p on p.game_id = f.game_id and p.team_id = f.team_id and p.kind = 'plant' join team_rounds r on r.game_id = p.game_id and r.round_number = p.round_number and r.team_id = p.team_id
where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2, 3;

-- name: Kills on the minimap
select f.map, r.side, floor(k.victim_x * 20) square_x, floor(k.victim_y * 20) square_y, count(*) kills from team_game_facts f join events.kills k on k.game_id = f.game_id and k.killer_team_id = f.team_id
join team_rounds r on r.game_id = k.game_id and r.round_number = k.round_number and r.team_id = f.team_id where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2, 3, 4;

-- name: Abilities in the first 20 seconds, one map
select r.side, a.name ability, a.kind, floor(c.x * 20) square_x, floor(c.y * 20) square_y, count(*) uses, count(distinct f.game_id) maps, round(avg(c.happened_at)::numeric, 1) happened_at
from team_game_facts f join events.casts c on c.game_id = f.game_id and c.team_id = f.team_id and c.happened_at between 0 and 20 join abilities a on a.id = c.ability_id
join team_rounds r on r.game_id = c.game_id and r.round_number = c.round_number and r.team_id = c.team_id
where f.team = :team and (:year = 0 or f.year = :year) and f.map = (select map from team_game_facts where team = :team group by 1 order by count(*) desc limit 1) group by 1, 2, 3, 4, 5 order by uses desc limit 200;

-- name: Operator: who, where from, how it goes
select f.player, r.side, r.operator_origin, count(*) rounds, count(*) filter (where r.is_round_winner) won, sum(r.kills) kills from player_game_facts f
join player_round_facts r on r.game_id = f.game_id and r.player_id = f.player_id and r.weapon = 'operator' where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2, 3 order by rounds desc;

-- name: Defenders at 20 seconds, all maps
select f.map, floor(p.x * 20) square_x, floor(p.y * 20) square_y, count(*) times, count(distinct (f.game_id, p.round_number)) rounds from team_game_facts f
join round_positions p on p.game_id = f.game_id and p.team_id = f.team_id and p.side = 'defender' and p.happened_at = 20 where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2, 3;

-- name: Weapons of each player
select f.player, p.weapon, sum(p.kills) kills, count(distinct f.game_id) maps from player_game_facts f join player_weapons p on p.game_id = f.game_id and p.player_id = f.player_id
where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2 order by kills desc;

-- name: One round, everything for the replay
select (select json_agg(x order by event_number) from events.kills x where x.game_id = g.id and x.round_number = 1) kills, (select json_agg(x order by event_number) from events.casts x where x.game_id = g.id and x.round_number = 1) abilities,
  (select json_agg(x) from events.movement x where x.game_id = g.id and x.round_number = 1) places, (select json_agg(x) from player_rounds x where x.game_id = g.id and x.round_number = 1) players
from games g where g.id = (select game_id from team_game_facts where team = :team and (:year = 0 or year = :year) and has_timeline order by started_at desc limit 1);

-- name: All teams compared
select f.team, count(distinct f.game_id) maps, count(*) rounds, avg(r.is_winner::int)::real rounds_won, avg(r.is_winner::int) filter (where r.side = 'attacker')::real attack, avg(r.is_winner::int) filter (where r.side = 'defender')::real defense,
  avg(r.is_winner::int) filter (where r.round_number in (1, 13))::real pistols from team_game_facts f join team_rounds r on r.game_id = f.game_id and r.team_id = f.team_id where (:year = 0 or f.year = :year) group by 1 having count(distinct f.game_id) >= 10 order by rounds_won desc;

-- name: Movement: where attackers are in the first 30 seconds, one map
select floor(p.x * 40) square_x, floor(p.y * 40) square_y, count(*) places, count(distinct (p.game_id, p.round_number)) rounds from team_game_facts f
join movement_points p on p.game_id = f.game_id and p.team_id = f.team_id and p.side = 'attacker' and p.happened_at <= 30
where f.team = :team and (:year = 0 or f.year = :year) and f.map = (select map from team_game_facts where team = :team group by 1 order by count(*) desc limit 1) group by 1, 2;

-- name: Movement: where snipers stand, all maps
select f.map, p.weapon, p.side, floor(p.x * 40) square_x, floor(p.y * 40) square_y, count(*) places, count(distinct (p.game_id, p.round_number)) rounds from team_game_facts f
join movement_points p on p.game_id = f.game_id and p.team_id = f.team_id and p.weapon_kind = 'sniper' where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2, 3, 4, 5;

-- name: Who helps whom
select p.killer, p.assister, sum(p.kills) kills, count(*) maps from team_game_facts f join assist_pair_facts p on p.game_id = f.game_id and p.team_id = f.team_id
where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2 order by kills desc limit 40;

-- name: Upcoming matches
select started_at, league, tournament, stage, group_name, best_of, team_1, team_2 from match_list where status = 'planned' and :team in (team_1, team_2) and (:year = 0 or year >= :year) order by started_at limit 20;

-- name: Matches we do not count, and why
select started_at::date as day, league, tournament, team_1, team_1_score, team_2_score, team_2, excluded_reason from match_list where status = 'excluded' and :team in (team_1, team_2) and (:year = 0 or year = :year) order by started_at desc;
