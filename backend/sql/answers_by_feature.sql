-- Stored answers per feature.
SELECT a.feature,
       count(*)               AS answers,
       count(DISTINCT a.team) AS teams
FROM answers a
GROUP BY a.feature
ORDER BY a.feature;
