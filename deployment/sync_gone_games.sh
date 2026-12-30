#!/bin/bash
#
# Install the nginx map of purged games and reload — but only when it changed.
#
# The application writes the map (it is the only thing that knows which games
# were purged) and runs as www-data; /etc/nginx belongs to root. This carries
# it across that line, which is the same split every other part of the deploy
# respects.
#
# `nginx -t` before every reload, without exception. A map this size is one
# unquoted character away from a config nginx refuses to start with, and a
# refused reload on a live origin is a site that is down rather than a page
# that is wrong.

set -euo pipefail

SRC=/var/www/techplay/backend/storage/app/nginx/techplay-gone-games.conf
DST=/etc/nginx/conf.d/techplay-gone-games.conf

if [ ! -f "$SRC" ]; then
  echo "  nema generisane mape ($SRC) — preskacem"
  exit 0
fi

# Only what WriteGoneGamesMap writes: comments, the two hash sizes, the map and
# its entries. The application wrote this file and nginx is about to read it as
# root, so a compromised application must not be able to add a directive of its
# own to the web server by way of a list of deleted games. `nginx -t` further
# down would pass such a line: it checks that a file parses, not what it does.
SHAPE='^(#.*|[[:space:]]*|map_hash_(max|bucket)_size [0-9]+;|map \$uri \$tp_game_gone \{|    default 0;|    /games/[A-Za-z0-9._-]+ 1;|\})$'
if [ -L "$SRC" ] || grep -Evq "$SHAPE" "$SRC"; then
  echo "  mapa je link ili ima red koji nije unos mape — NE instaliram je:"
  grep -Evn "$SHAPE" "$SRC" | head -3 | cut -c1-120
  exit 1
fi

if [ -f "$DST" ] && cmp -s "$SRC" "$DST"; then
  echo "  mapa obrisanih igara nepromijenjena ($(grep -c ' 1;' "$DST" || true) unosa)"
  exit 0
fi

# Keep the old one: if the new map is bad, nginx -t fails and we put it back
# rather than leaving the server unable to start on its next restart.
BACKUP=""
if [ -f "$DST" ]; then
  BACKUP=$(mktemp)
  cp "$DST" "$BACKUP"
fi

cp "$SRC" "$DST"

if ! nginx -t 2>/dev/null; then
  echo "  nginx odbio novu mapu — vracam staru"
  if [ -n "$BACKUP" ]; then
    cp "$BACKUP" "$DST"
  else
    rm -f "$DST"
  fi
  nginx -t
  exit 1
fi

systemctl reload nginx
echo "  mapa obrisanih igara instalirana: $(grep -c ' 1;' "$DST" || true) unosa, nginx reloadovan"

[ -n "$BACKUP" ] && rm -f "$BACKUP"
exit 0
