do $$ begin
  execute format('alter database %I set random_page_cost = 1.1', current_database());
  execute format('alter database %I set jit = off', current_database());
  execute format('alter database %I set work_mem = %L', current_database(), '16MB');
  execute format('alter database %I set join_collapse_limit = 12', current_database());
  execute format('alter database %I set from_collapse_limit = 12', current_database());
  execute format('alter database %I set geqo_threshold = 14', current_database());
  execute format('alter database %I set timezone = %L', current_database(), 'UTC');
end $$;
