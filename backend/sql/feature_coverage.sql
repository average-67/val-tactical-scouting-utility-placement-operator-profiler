-- Teams each feature answers for, against the teams /api/teams lists: a gap is a team a coach can pick but gets no answer for.
SELECT a.feature,
       count(DISTINCT a.team)                  AS teams_answered,
       (SELECT count(*) FROM catalog_teams)    AS teams_listed
FROM answers a
WHERE a.team <> ''
GROUP BY a.feature
ORDER BY teams_answered;
