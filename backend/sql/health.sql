-- What /api/health reports, straight from the app database (aggregates only).
SELECT key, value
FROM manifest
WHERE key IN ('version', 'data_cut', 'teams', 'maps', 'rules')
ORDER BY key;
