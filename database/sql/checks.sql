select
  'games without exactly two teams' as test,
  count(*) wrong
from
  (
    select
      g.id
    from
      games g
      left join team_games t on t.game_id = g.id
    group by
      1
    having
      count(t.*) <> 2
  ) x
union all
select
  'games without a winner',
  count(*)
from
  games g
where
  not exists (
    select
    from
      team_games t
    where
      t.game_id = g.id
      and is_winner
  )
union all
select
  'hackathon games without ten players',
  count(*)
from
  (
    select
      g.id
    from
      games g
      left join player_games p on p.game_id = g.id
    where
      has_timeline
    group by
      1
    having
      count(p.*) <> 10
  ) x
union all
select
  'teams of a game that are not in its match',
  count(*)
from
  team_games tg
  join games g on g.id = tg.game_id
  join matches m on m.id = g.match_id
where
  tg.team_id not in (m.team_1_id, m.team_2_id)
union all
select
  'matches with a gap in game numbers',
  count(*)
from
  (
    select
      match_id
    from
      games
    group by
      1
    having
      max(game_number) <> count(*)
  ) x
union all
select
  'matches whose status does not fit their games',
  count(*)
from
  matches m
where
  (status = 'played') <> exists (
    select
    from
      games g
    where
      g.match_id = m.id
  )
union all
select
  'scores that differ from the games won',
  count(*)
from
  (
    select
      m.team_1_score,
      m.team_2_score,
      count(*) filter (
        where
          t.team_id = m.team_1_id
      ) a,
      count(*) filter (
        where
          t.team_id = m.team_2_id
      ) b
    from
      matches m
      join games g on g.match_id = m.id
      join team_games t on t.game_id = g.id
      and t.is_winner
    group by
      m.id
  ) x
where
  (team_1_score, team_2_score) is distinct from (a, b)
union all
select
  'killers or victims in the wrong team',
  count(*)
from
  events.kills k
  left join player_games a on a.game_id = k.game_id
  and a.player_id = k.killer_id
  join player_games b on b.game_id = k.game_id
  and b.player_id = k.victim_id
where
  a.team_id <> k.killer_team_id
  or b.team_id <> k.victim_team_id
union all
select
  'movement in the wrong team',
  count(*)
from
  (
    select distinct
      game_id,
      player_id,
      team_id
    from
      events.movement
  ) m
  join player_games p using (game_id, player_id)
where
  p.team_id <> m.team_id
union all
select
  'hackathon games without movement of ten players',
  count(*)
from
  (
    select
      g.id
    from
      games g
      left join (
        select distinct
          game_id,
          player_id
        from
          events.movement
      ) m on m.game_id = g.id
    where
      has_timeline
    group by
      1
    having
      count(m.*) <> 10
  ) x
union all
select
  'pairs of players in two teams',
  count(*)
from
  assist_pairs h
  join player_games a on a.game_id = h.game_id
  and a.player_id = h.killer_id
  join player_games b on b.game_id = h.game_id
  and b.player_id = h.assister_id
where
  a.team_id <> b.team_id
union all
select
  'winners with fewer rounds than the loser, more than 1 in 1000 games (GRID counts some overtimes wrong)',
  greatest(
    count(*) - (
      select
        count(*)
      from
        games
    ) / 1000,
    0
  )
from
  team_games a
  join team_games b on b.game_id = a.game_id
  and b.team_id = a.opponent_id
where
  a.is_winner
  and a.rounds_won <= b.rounds_won
union all
select
  'rounds without exactly two teams',
  count(*)
from
  (
    select
      r.game_id
    from
      rounds r
      left join team_rounds t using (game_id, round_number)
    group by
      r.game_id,
      r.round_number
    having
      count(t.*) <> 2
  ) x
union all
select
  'games where rounds won differ from the score by more than 3',
  count(*)
from
  (
    select
      t.rounds_won,
      count(r.*) filter (
        where
          r.is_winner
      ) n
    from
      team_games t
      left join team_rounds r using (game_id, team_id)
    group by
      t.game_id,
      t.team_id
  ) x
where
  abs(rounds_won - n) > 3
union all
select
  'games with more than one missing round',
  count(*)
from
  (
    select
      game_id
    from
      rounds
    group by
      1
    having
      max(round_number) - count(*) > 1
  ) x
union all
select
  'player rounds in the wrong team',
  count(*)
from
  player_rounds r
  join player_games p using (game_id, player_id)
where
  p.team_id <> r.team_id
union all
select
  'kills that differ from the kill list',
  count(*)
from
  (
    select
      r.kills,
      k.n
    from
      (
        select
          game_id,
          round_number,
          player_id,
          kills
        from
          player_rounds
          join games g on g.id = game_id
        where
          has_timeline
      ) r
      full join (
        select
          game_id,
          round_number,
          killer_id player_id,
          count(*) n
        from
          events.kills
        group by
          1,
          2,
          3
      ) k using (game_id, round_number, player_id)
  ) x
where
  coalesce(kills, 0) <> coalesce(n, 0)
union all
select
  'open access games with numbers they cannot have',
  count(*)
from
  player_rounds p
  join games g on g.id = p.game_id
where
  not has_timeline
  and num_nonnulls (loadout_value, primary_weapon_id, sidearm_id, credits_before_buy) > 0
union all
select
  'places far off the minimap',
  count(*)
from
  events.kills
where
  not (
    victim_x between -0.05 and 1.05
    and victim_y between -0.05 and 1.05
  )
union all
select
  'player totals that differ from the sum of the rounds (games with every round)',
  count(*)
from
  (
    select
      p.kills,
      p.deaths,
      p.assists,
      p.damage_dealt,
      sum(r.kills) k,
      sum(r.deaths) d,
      sum(r.assists) a,
      sum(r.damage_dealt) dm
    from
      player_games p
      join player_rounds r using (game_id, player_id)
    where
      p.game_id not in (
        select
          game_id
        from
          rounds r
          join (
            select
              game_id,
              sum(rounds_won) played
            from
              team_games
            group by
              1
          ) s using (game_id)
        group by
          1,
          played
        having
          played <> count(*)
          or max(round_number) <> count(*)
      )
    group by
      p.game_id,
      p.player_id
  ) x
where
  (kills, deaths, assists) is distinct from (k, d, a)
  or damage_dealt <> dm
union all
select
  'assists that differ from the pairs',
  count(*)
from
  (
    select
      p.assists,
      coalesce(sum(h.kills), 0) n
    from
      player_games p
      join games g on g.id = p.game_id
      left join assist_pairs h on h.game_id = p.game_id
      and h.assister_id = p.player_id
    group by
      p.game_id,
      p.player_id
  ) x
where
  assists <> n
union all
select
  'players without their agent, from 2024 on',
  count(*)
from
  player_games p
  join games g on g.id = p.game_id
where
  agent_id is null
  and g.started_at >= '2024-01-01'
union all
select
  'players without their totals, from 2023 on',
  (
    select
      count(*)
    from
      player_games p
      join games g on g.id = p.game_id
    where
      kills is null
      and g.started_at >= '2023-01-01'
  )
union all
select
  'deaths that are in no list, more than 1 in 10000',
  case
    when d.all_deaths - k.kills - l.other > d.all_deaths / 10000 then d.all_deaths - k.kills - l.other
    else 0
  end
from
  (
    select
      sum(p.deaths) all_deaths
    from
      player_games p
      join games g on g.id = p.game_id
    where
      has_timeline
  ) d,
  (
    select
      count(*) kills
    from
      events.kills
  ) k,
  (
    select
      count(*) other
    from
      events.other_deaths l
      join rounds r using (game_id, round_number)
    where
      cause = 'teammate'
      or cause = 'self'
      and l.happened_at <= r.decided_at
  ) l
union all
select
  'kills by weapon that are more than the kills',
  count(*)
from
  (
    select
      sum(kills) n,
      game_id,
      round_number,
      player_id
    from
      player_round_weapons
    group by
      2,
      3,
      4
  ) w
  join player_rounds r using (game_id, round_number, player_id)
where
  n > r.kills
