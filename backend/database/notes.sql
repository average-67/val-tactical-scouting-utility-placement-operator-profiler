-- The usual meaning of a column name, for every column without its own note in migrations/versions/0001_base.sql. Runs on every update.
do $$ declare c record; begin
for c in select n.nspname s, k.relname t, a.attname col, v.note from (values
  ('ability_id', 'the ability used'), ('agent_id', 'the agent played'), ('amount', 'health and shield taken away'), ('assists', 'kills this player or team helped with'),
  ('attacker_id', 'the player who hit'), ('attacker_team_id', 'the team that hit'), ('attacker_x', 'where the attacker stood, as victim_x'), ('attacker_y', 'as attacker_x, from the top'), ('barons', 'Barons taken'), ('best_of', 'games planned: 1, 3 or 5'), ('body_part', 'where it hit'),
  ('champion_id', 'the champion played'), ('change', 'what happened to the match'), 
  ('damage_dealt', 'damage to enemies'), ('damage_taken', 'damage from enemies'), ('deaths', 'times killed'), ('defuses', 'spikes defused'), ('dragon_type', 'only for dragons'), ('dragons', 'dragons taken, elder dragons too'),
  ('game_id', 'the game it belongs to'), ('game_number', 'which game of the match: 1, 2, 3'), ('grubs', 'Void Grubs taken'),
  ('happened_at', 'seconds after the buy phase of the round; negative: during it'), ('has_defused', 'finished a defuse'), ('has_planted', 'planted the spike'),
  ('heralds', 'Rift Heralds taken'), ('id', 'our own number'), ('inhibitors', 'inhibitors destroyed'), ('is_international', 'teams of several regions meet: Worlds, Masters'), ('is_winner', 'won it'), ('item_id', 'the item'),
  ('killer_id', 'the player who killed'), ('killer_team_id', 'the team that killed'), ('killer_x', 'where the killer stood, as victim_x'), ('killer_y', 'as killer_x, from the top'), ('kills', 'enemies killed'), ('kind', 'what sort of thing it is'), ('action', 'what was done'),
  ('lane', 'top, mid or bot, where it has one'), ('league_id', 'the league it belongs to'), ('level', 'the level reached'), ('load_log_id', 'the update'), ('look_y', 'as look_x'), ('look_z', 'as look_x, up and down'),
  ('map_id', 'the map'), ('match_id', 'the match it belongs to'), ('minute', 'minute of the game: 0 is the first one'), ('name', 'name shown on the page'),
  ('opponent_id', 'the other team'), ('patch_id', 'the game version'), ('penta_kills', '5 kills in a row, as GRID counts them'), ('quadra_kills', '4 kills in a row, as GRID counts them'), ('triple_kills', '3 kills in a row, as GRID counts them'),
  ('plants', 'spikes planted'), ('player_id', 'the player'), ('role', 'what the player or agent does in the team'), ('round_number', 'round of the game: 1, 2, 3'),
  ('side', 'the side the team was on'), ('slot', 'which button'), ('slug', 'page address and filter'), ('started_at', 'when it began, UTC'), ('stats', 'GRID''s own names and numbers, unchanged'), ('step_number', 'order: 1, 2, 3'),
  ('team_1_id', 'the team with the smaller number'), ('team_2_id', 'the other team'), ('team_id', 'the team'), ('tier_type', 'main event, qualifier or show match'), ('tournament_id', 'the tournament it belongs to'),
  ('version_num', 'the last file of migrations/versions that ran'), ('victim_id', 'the player who was hit or killed'), ('victim_team_id', 'the team of the victim'), ('victim_x', '0 to 1 on the minimap, from the left'), ('victim_y', 'as victim_x, from the top'),
  ('weapon_id', 'the weapon; empty: an ability'), ('x', '0 to 1 on the minimap, from the left'), ('y', 'as x, from the top')) v(name, note)
join pg_attribute a on a.attname = v.name and a.attnum > 0 join pg_class k on k.oid = a.attrelid and k.relkind = 'r' join pg_namespace n on n.oid = k.relnamespace
where n.nspname in ('public', 'events', 'raw', 'data_loading') and col_description(k.oid, a.attnum) is null
loop execute format('comment on column %I.%I.%I is %L', c.s, c.t, c.col, c.note); end loop;
-- the words a column can have, straight from its type
for c in select n.nspname s, k.relname t, a.attname col, regexp_replace(coalesce(col_description(k.oid, a.attnum), ''), '\.? ?One of: .*$', '') note, string_agg(e.enumlabel, ', ' order by e.enumsortorder) words
from pg_attribute a join pg_class k on k.oid = a.attrelid and k.relkind = 'r' join pg_namespace n on n.oid = k.relnamespace join pg_enum e on e.enumtypid = a.atttypid
where n.nspname in ('public', 'events', 'raw', 'data_loading') and a.attnum > 0 group by 1, 2, 3, 4
loop execute format('comment on column %I.%I.%I is %L', c.s, c.t, c.col, case when c.note = '' then '' else c.note || '. ' end || 'One of: ' || c.words); end loop;
comment on table data_loading.alembic_version is 'Which version the tables have. Alembic keeps it.';
end $$;
