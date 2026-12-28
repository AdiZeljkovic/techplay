#!/bin/bash
# Loads the clean copy from stdin (gzip) on the dev box.
#
# Into a new database that is swapped in at the end, so a connection dropped
# halfway leaves yesterday's copy working instead of half of today's.
set -euo pipefail

[ "$(hostname)" = techplay-dev ] || { echo "This only runs on techplay-dev." >&2; exit 1; }

cd /
export PGOPTIONS="-c client_min_messages=warning"
pg() { sudo -u postgres --preserve-env=PGOPTIONS psql -qAtX -v ON_ERROR_STOP=1 "$@"; }

# The box's own default is SQL_ASCII, which takes any bytes and then cannot escape a dash in JSON. Same as production instead.
pg -c "drop database if exists techplay_new" -c "create database techplay_new owner techplay encoding 'UTF8' lc_collate 'en_US.UTF-8' lc_ctype 'en_US.UTF-8' template template0"
pg -d techplay_new -c "create extension pg_trgm" -c "create extension pg_stat_statements" -c "alter schema public owner to techplay"

# As the application's own role, so every table belongs to it as in production.
gunzip | PGOPTIONS="$PGOPTIONS -c role=techplay" sudo -u postgres --preserve-env=PGOPTIONS \
    psql -d techplay_new -qAtX -v ON_ERROR_STOP=1 -o /dev/null

pg -d techplay_new -c "select 1 from dev_copy_complete" | grep -q 1 || { echo "The copy is incomplete." >&2; exit 1; }

# Trust nothing: look for people in what actually arrived.
LEAK=$(pg -d techplay_new -c "select (select count(*) from users where email not like '%@dev.invalid' or password <> '!')
    + (select count(*) from personal_access_tokens) + (select count(*) from connected_accounts) + (select count(*) from user_integrations)
    + (select count(*) from messages) + (select count(*) from newsletter_subscribers) + (select count(*) from orders)
    + (select count(*) from gw2_accounts) + (select count(*) from sessions) + (select count(*) from mail_campaign_recipients)
    + (select count(*) from giveaway_entries) + (select count(*) from analytics_events) + (select count(*) from notifications)")
[ "$LEAK" = 0 ] || { pg -c "drop database techplay_new"; echo "Personal data in the copy ($LEAK rows). Dropped it." >&2; exit 1; }

pg -c "select pg_terminate_backend(pid) from pg_stat_activity where datname in ('techplay', 'techplay_new') and pid <> pg_backend_pid()" >/dev/null
pg -c "drop database if exists techplay" -c "alter database techplay_new rename to techplay"
pg -d techplay -c "analyze"

echo "Loaded: $(pg -d techplay -c "select (select count(*) from games) || ' games, ' || (select count(*) from articles) || ' articles, ' || (select count(*) from users) || ' masked users, ' || pg_size_pretty(pg_database_size('techplay'))")"
