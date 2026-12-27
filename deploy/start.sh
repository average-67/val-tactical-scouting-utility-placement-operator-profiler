#!/bin/sh
# The container's command. Without a database that `serve` accepts, it answers the healthcheck with a
# placeholder: Railway only takes an upload while a deployment is active.
db=$VAL_SCOUT_APP_DB
port=${PORT:-8200}
trap 'kill $(jobs -p) 2>/dev/null; exit 0' INT TERM
page=$(mktemp -d)
mkdir "$page/api"
chmod 755 "$page"
# root only moves the upload into place; what answers the internet runs as nobody and can write nothing
nobody="setpriv --reuid=65534 --regid=65534 --clear-groups"
echo '{"status":"no data"}' >"$page/api/health"
echo "<p>Vantage has no data yet.</p>" >"$page/index.html"
while :; do
  # deploy/railway-data.sh gives a finished upload this name
  if [ -f "$db.new" ]; then mv "$db.new" "$db"; fi
  if [ -f "$db" ]; then
    chmod -R a+rX "$(dirname "$db")"
    $nobody val-scout serve --host 0.0.0.0 --port "$port" &
    wait $!
  fi
  echo "not serving: no database (deploy/railway-data.sh) or the reason above; next try in 15 s"
  $nobody python -m http.server --directory "$page" "$port" 2>/dev/null &
  placeholder=$!
  sleep 15 &
  wait $!
  kill "$placeholder"
  wait "$placeholder"
done
