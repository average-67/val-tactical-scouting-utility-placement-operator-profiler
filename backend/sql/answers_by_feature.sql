-- Stored answers per feature, and how many keys the privacy floor removed.
SELECT a.feature,
       count(*)               AS answers,
       count(DISTINCT a.team) AS teams,
       (SELECT count(*) FROM suppressed s WHERE s.feature = a.feature) AS suppressed
FROM answers a
GROUP BY a.feature
ORDER BY a.feature;
