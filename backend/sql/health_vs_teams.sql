-- Cross-check: the team count /api/health reports against the teams /api/teams lists.
SELECT (SELECT CAST(value AS INTEGER) FROM manifest WHERE key = 'teams') AS health_teams,
       (SELECT count(*) FROM catalog_teams)                             AS listed_teams;
