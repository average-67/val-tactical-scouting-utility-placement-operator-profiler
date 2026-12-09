-- Teams with stored rows per feature, against the teams /api/teams lists. Matchup rows are optional pair counters, not complete matchup answers.
SELECT a.feature,
       count(DISTINCT a.team)                  AS teams_with_stored_rows,
       (SELECT count(*) FROM catalog_teams)    AS teams_listed
FROM answers a
WHERE a.team <> ''
GROUP BY a.feature
ORDER BY teams_with_stored_rows;
