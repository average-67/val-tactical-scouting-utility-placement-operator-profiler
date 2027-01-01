drop schema if exists api cascade;

create schema api;

create view api.games as
select
  g.id game,
  g.match_id series,
  g.game_number,
  mp.slug map,
  p.game_version patch,
  g.started_at,
  l.name || ' - ' || concat_ws(
    ' ',
    nullif(t.name, l.name),
    case
      when t.slug ~ '-20\d\d$' then t.year
    end
  ) event,
  t.slug event_key,
  l.name league,
  t.year::int season,
  a.slug team_1,
  b.slug team_2,
  ag.rounds_won rounds_1,
  bg.rounds_won rounds_2,
  case
    when ag.is_winner then a.slug
    else b.slug
  end winner,
  initcap(replace(m.stage, '_', ' ')) stage,
  m.best_of::int,
  g.has_timeline detail
from
  games g
  join matches m on m.id = g.match_id
  join tournaments t on t.id = m.tournament_id
  join leagues l on l.id = t.league_id
  join maps mp on mp.id = g.map_id
  join team_games ag on ag.game_id = g.id
  and ag.team_id = m.team_1_id
  join team_games bg on bg.game_id = g.id
  and bg.team_id = m.team_2_id
  join teams a on a.id = ag.team_id
  join teams b on b.id = bg.team_id
  left join patches p on p.id = g.patch_id;

create view api.rosters as
select
  pg.game_id game,
  t.slug team,
  pg.player_id player,
  lower(a.name) agent,
  g.has_timeline detail,
  pg.kills,
  pg.deaths,
  pg.assists,
  pg.orbs
from
  player_games pg
  join games g on g.id = pg.game_id
  join teams t on t.id = pg.team_id
  left join agents a on a.id = pg.agent_id;

create view api.weapon_kills as
with
  totals as (
    select
      game_id,
      player_id,
      weapon_id,
      sum(kills)::int kills
    from
      player_round_weapons
    group by
      1,
      2,
      3
  )
select
  k.game_id game,
  t.slug team,
  k.player_id player,
  w.slug weapon,
  k.kills,
  g.has_timeline detail
from
  totals k
  join games g on g.id = k.game_id
  join player_games pg on pg.game_id = k.game_id
  and pg.player_id = k.player_id
  join teams t on t.id = pg.team_id
  join weapons w on w.id = k.weapon_id;

create view api.round_counts as
select
  pr.game_id game,
  t.slug team,
  pr.player_id player,
  count(*) filter (
    where
      tr.side = 'attacker'
  )::int attack_rounds,
  count(*) filter (
    where
      tr.side = 'defender'
  )::int defense_rounds,
  count(*) filter (
    where
      pr.deaths = 0
  )::int survived,
  count(*) filter (
    where
      pr.has_planted
  )::int plants,
  count(*) filter (
    where
      pr.has_defused
  )::int defuses,
  count(*) filter (
    where
      pr.kills = 2
  )::int kills_2,
  count(*) filter (
    where
      pr.kills = 3
  )::int kills_3,
  count(*) filter (
    where
      pr.kills = 4
  )::int kills_4,
  count(*) filter (
    where
      pr.kills >= 5
  )::int kills_5,
  g.has_timeline detail
from
  player_rounds pr
  join games g on g.id = pr.game_id
  join team_rounds tr on tr.game_id = pr.game_id
  and tr.round_number = pr.round_number
  and tr.team_id = pr.team_id
  and tr.is_winner is not null
  join teams t on t.id = pr.team_id
group by
  pr.game_id,
  t.slug,
  pr.player_id,
  g.has_timeline;

create view api.assists as
select
  p.game_id game,
  t.slug team,
  p.killer_id killer,
  p.assister_id assister,
  p.kills,
  g.has_timeline detail
from
  assist_pairs p
  join games g on g.id = p.game_id
  join player_games pg on pg.game_id = p.game_id
  and pg.player_id = p.killer_id
  join teams t on t.id = pg.team_id;

create view api.rounds as
select
  tr.game_id game,
  tr.round_number round,
  t.slug team,
  tr.side::text side,
  tr.is_winner won,
  r.win_type::text win_type,
  g.has_timeline detail
from
  team_rounds tr
  join games g on g.id = tr.game_id
  join teams t on t.id = tr.team_id
  join rounds r on r.game_id = tr.game_id
  and r.round_number = tr.round_number
where
  tr.is_winner is not null;

create view api.round_facts as
with
  loadouts as (
    select
      pr.game_id,
      pr.round_number,
      pr.team_id,
      sum(pr.loadout_value)::int loadout,
      sum(pr.credits_after_buy)::int credits,
      array_agg(distinct w.slug) filter (
        where
          w.slug is not null
      ) weapons
    from
      player_rounds pr
      left join weapons w on w.id = pr.primary_weapon_id
    group by
      1,
      2,
      3
  ),
  openings as (
    select distinct
      on (game_id, round_number) game_id,
      round_number,
      happened_at,
      killer_id,
      victim_id,
      killer_team_id
    from
      events.kills
    where
      happened_at >= 0
      and killer_team_id <> victim_team_id
    order by
      game_id,
      round_number,
      happened_at,
      killer_id,
      victim_id
  )
select
  tr.game_id game,
  tr.round_number round,
  t.slug team,
  tr.side::text side,
  tr.is_winner won,
  l.loadout,
  l.credits,
  buy_type (tr.round_number, l.loadout)::text buy,
  coalesce(l.weapons, '{}') weapons,
  o.happened_at opening_at,
  o.killer_team_id = tr.team_id opening_won,
  o.killer_id opening_killer,
  o.victim_id opening_victim,
  p.happened_at planted_at,
  p.attackers_alive,
  p.attackers_far_away attackers_far
from
  team_rounds tr
  join games g on g.id = tr.game_id
  and g.has_timeline
  join teams t on t.id = tr.team_id
  left join loadouts l on l.game_id = tr.game_id
  and l.round_number = tr.round_number
  and l.team_id = tr.team_id
  left join openings o on o.game_id = tr.game_id
  and o.round_number = tr.round_number
  left join plant_facts p on p.game_id = tr.game_id
  and p.round_number = tr.round_number
where
  tr.is_winner is not null;

create view api.loadouts as
select
  pr.game_id game,
  pr.round_number round,
  t.slug team,
  tr.side::text side,
  tr.is_winner won,
  pr.player_id player,
  lower(a.name) agent,
  w.slug weapon,
  s.slug sidearm,
  coalesce(pr.has_used_ultimate, false) used_ultimate,
  f.weapon_origin::text gun_from
from
  player_rounds pr
  join player_round_facts f on f.game_id = pr.game_id
  and f.round_number = pr.round_number
  and f.player_id = pr.player_id
  join games g on g.id = pr.game_id
  and g.has_timeline
  join team_rounds tr on tr.game_id = pr.game_id
  and tr.round_number = pr.round_number
  and tr.team_id = pr.team_id
  and tr.is_winner is not null
  join player_games pg on pg.game_id = pr.game_id
  and pg.player_id = pr.player_id
  join teams t on t.id = pr.team_id
  left join agents a on a.id = pg.agent_id
  left join weapons w on w.id = pr.primary_weapon_id
  left join weapons s on s.id = pr.sidearm_id;

create view api.unused_abilities as
select
  u.game_id game,
  t.slug team,
  u.player_id player,
  a.slug ability,
  u.unused
from
  player_round_abilities u
  join player_games pg on pg.game_id = u.game_id
  and pg.player_id = u.player_id
  join teams t on t.id = pg.team_id
  join abilities a on a.id = u.ability_id;

create view api.kills as
select
  k.game_id game,
  mp.slug map,
  k.round_number round,
  k.happened_at t,
  k.event_number,
  k.killer_id killer,
  kt.slug killer_team,
  tr.side::text killer_side,
  k.victim_id victim,
  vt.slug victim_team,
  w.slug weapon,
  k.killer_x killer_u,
  k.killer_y killer_v,
  k.victim_x victim_u,
  k.victim_y victim_v,
  k.assister_ids assisters,
  ab.slug ability
from
  events.kills k
  join games g on g.id = k.game_id
  join maps mp on mp.id = g.map_id
  join team_rounds tr on tr.game_id = k.game_id
  and tr.round_number = k.round_number
  and tr.team_id = k.killer_team_id
  and tr.is_winner is not null
  join teams kt on kt.id = k.killer_team_id
  join teams vt on vt.id = k.victim_team_id
  left join weapons w on w.id = k.weapon_id
  left join abilities ab on ab.id = k.ability_id;

create view api.damage as
select
  d.game_id game,
  mp.slug map,
  d.round_number round,
  d.attacker_id attacker,
  t.slug attacker_team,
  tr.side::text attacker_side,
  d.victim_id victim,
  vt.slug victim_team,
  a.slug ability,
  d.amount,
  d.body_part::text body_part,
  d.victim_x victim_u,
  d.victim_y victim_v
from
  events.damage d
  join games g on g.id = d.game_id
  join maps mp on mp.id = g.map_id
  join team_rounds tr on tr.game_id = d.game_id
  and tr.round_number = d.round_number
  and tr.team_id = d.attacker_team_id
  and tr.is_winner is not null
  join teams t on t.id = d.attacker_team_id
  join teams vt on vt.id = d.victim_team_id
  left join abilities a on a.id = d.ability_id
where
  d.attacker_team_id <> d.victim_team_id;

create view api.casts as
select
  c.game_id game,
  mp.slug map,
  c.round_number round,
  c.happened_at t,
  c.event_number,
  t.slug team,
  tr.side::text side,
  c.player_id player,
  lower(ag.name) agent,
  a.slug ability,
  a.slot::text slot,
  c.x u,
  c.y v,
  - c.look_y view_x,
  c.look_x view_y,
  c.look_z view_z
from
  events.casts c
  join games g on g.id = c.game_id
  join maps mp on mp.id = g.map_id
  join team_rounds tr on tr.game_id = c.game_id
  and tr.round_number = c.round_number
  and tr.team_id = c.team_id
  and tr.is_winner is not null
  join teams t on t.id = c.team_id
  join abilities a on a.id = c.ability_id
  and a.slot is not null
  join player_games pg on pg.game_id = c.game_id
  and pg.player_id = c.player_id
  left join agents ag on ag.id = pg.agent_id;

create view api.spike as
select
  s.game_id game,
  s.round_number round,
  s.happened_at t,
  s.player_id player,
  t.slug team,
  replace(s.action::text, ' ', '_') action,
  s.x u,
  s.y v
from
  events.spike s
  join teams t on t.id = s.team_id
where
  s.action in ('planted', 'defuse started', 'defused');

create view api.orbs as
select
  o.game_id game,
  mp.slug map,
  o.round_number round,
  t.slug team,
  tr.side::text side,
  o.x u,
  o.y v
from
  events.orbs o
  join games g on g.id = o.game_id
  join maps mp on mp.id = g.map_id
  join teams t on t.id = o.team_id
  join team_rounds tr on tr.game_id = o.game_id
  and tr.round_number = o.round_number
  and tr.team_id = o.team_id
  and tr.is_winner is not null;

create view api.stands as
select
  m.game_id game,
  mp.slug map,
  m.round_number round,
  t.slug team,
  tr.side::text side,
  m.player_id player,
  w.slug weapon,
  m.xs us,
  m.ys vs
from
  events.movement m
  join games g on g.id = m.game_id
  join maps mp on mp.id = g.map_id
  join team_rounds tr on tr.game_id = m.game_id
  and tr.round_number = m.round_number
  and tr.team_id = m.team_id
  and tr.is_winner is not null
  join teams t on t.id = m.team_id
  left join player_rounds pr on pr.game_id = m.game_id
  and pr.round_number = m.round_number
  and pr.player_id = m.player_id
  left join weapons w on w.id = pr.primary_weapon_id;

create view api.vetoes as
select
  v.match_id series,
  v.step_number step,
  v.action::text action,
  t.slug team,
  mp.slug map,
  c.slug side_by,
  v.chosen_side::text side
from
  veto_facts v
  join maps mp on mp.id = v.map_id
  left join teams t on t.id = v.team_id
  left join teams c on c.id = v.side_chosen_by_team_id;

create view api.teams as
select
  t.slug team,
  t.name,
  t.is_tracked tracked,
  t.short_name tag,
  case
    when t.country_code not in ('ru', 'by') then t.country_code::text
  end country,
  t.region::text region,
  t.main_colour colour
from
  teams t;

create view api.players as
select
  p.id player,
  p.name,
  case
    when p.country_code not in ('ru', 'by') then p.country_code::text
  end country,
  p.region::text region
from
  players p;

create view api.versions as
select
  (
    select
      max(id)
    from
      data_loading.load_logs
    where
      status = 'completed'
  )
load,
(
  select
    max(id)
  from
    data_loading.evaluations
) evaluation;
