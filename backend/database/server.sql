-- Settings that make the pages fast. Set on the database, so they also work on a rented server.
do $$ begin
  execute format('alter database %I set random_page_cost = 1.1', current_database()); -- SSD: indexes are cheap
  execute format('alter database %I set jit = off', current_database()); -- it costs more than it saves on short questions
  execute format('alter database %I set work_mem = %L', current_database(), '16MB');
  -- a question over the ready joins has more than 8 tables: from there PostgreSQL would no longer look for the best order
  execute format('alter database %I set join_collapse_limit = 12', current_database());
  execute format('alter database %I set from_collapse_limit = 12', current_database());
  execute format('alter database %I set geqo_threshold = 14', current_database());
  execute format('alter database %I set timezone = %L', current_database(), 'UTC');
end $$;
