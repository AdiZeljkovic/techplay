#!/bin/bash
# A copy of the production database with nobody in it.
#
# Runs ON PRODUCTION, reads only, and writes plain SQL to stdout; refresh-db.ps1
# pipes it to the dev box. The cleaning happens here, in the SELECTs, so personal
# data never leaves the server: there is no raw dump to forget about afterwards.
#
# An allowlist, not a blocklist. A table travels with its rows only if it is
# named below; every other one arrives empty. A new table holding emails is then
# an empty table in dev, not a leak nobody noticed.
set -euo pipefail

DB="${DB:-techplay}"
OWNER_ID="${OWNER_ID:-1}"   # whose own library travels, so a profile has something in it
export PGOPTIONS="-c default_transaction_read_only=on -c search_path=public"

# Catalogue, editorial and configuration. No row here describes a visitor.
FULL="achievements ad_campaigns analytics_daily articles broken_links categories customizations
faq_items game_external_ids game_links game_match_decisions game_prices game_relations game_series
game_store_links game_studio game_tombstones games giveaway_prize_tiers giveaway_tasks
gta6_characters gta6_vehicles gta6_weapons gta_locations guides
gw2_achievements gw2_catalog_meta gw2_changes gw2_events gw2_forge_recipes gw2_goals gw2_guides
gw2_item_prices gw2_items gw2_masteries gw2_products gw2_recipes gw2_reference gw2_rules gw2_sources
help_articles help_categories mail_templates media migrations model_has_permissions model_has_roles
page_seo permissions products quests ranks redirects reward_items role_has_permissions roles seasons
seo_metas studios support_tiers taggables tags videos"

# The owner's own rows, nobody else's.
OWN="quest_progress steam_achievements user_achievements user_customizations user_games"

as_pg() { if [ "$(id -un)" = postgres ]; then "$@"; else sudo -u postgres --preserve-env=PGOPTIONS "$@"; fi; }

# One snapshot for every part, or a row added halfway through breaks a foreign key.
coproc SNAP { as_pg psql -d "$DB" -qAtX; }
echo "begin isolation level repeatable read read only; select pg_export_snapshot();" >&"${SNAP[1]}"
read -r SNAPSHOT <&"${SNAP[0]}"
[ -n "$SNAPSHOT" ] || { echo "no snapshot" >&2; exit 1; }

DUMP=(as_pg nice -n 15 pg_dump -d "$DB" --snapshot="$SNAPSHOT" --no-owner --no-privileges --no-comments)

columns_of() {
    as_pg psql -d "$DB" -qAtX -c "select string_agg(quote_ident(column_name), ',' order by ordinal_position)
        from information_schema.columns where table_schema='public' and table_name='$1' and is_generated='NEVER'"
}

# rows <table> <columns> <query>
rows() {
    echo "COPY public.$1 ($2) FROM stdin;"
    # psql echoes the command tags of the statements before the COPY unless -q.
    as_pg nice -n 15 psql -d "$DB" -qAtX -v ON_ERROR_STOP=1 <<SQL
begin isolation level repeatable read read only;
set transaction snapshot '$SNAPSHOT';
copy ($3) to stdout;
commit;
SQL
    printf '\\.\n\n'
}

filtered() { local c; c="$(columns_of "$1")"; rows "$1" "$c" "select $c from $1 where $2"; }

"${DUMP[@]}" --section=pre-data

TABLES=()
for t in $FULL; do TABLES+=(-t "public.$t"); done
"${DUMP[@]}" --data-only "${TABLES[@]}"

# People. Everybody becomes "User 123"; whoever signs articles or works in the
# admin keeps the name the site already prints. Columns left out here take their
# default: Discord, Battle.net, Google and PayPal ids, location, specs, settings.
# '!' is no bcrypt hash, so nobody can log in until dev-user.php sets a password.
PUBLIC="(exists (select 1 from model_has_roles m where m.model_id = u.id) or exists (select 1 from articles a where a.author_id = u.id))"
rows users \
    "id,name,email,email_verified_at,password,username,display_name,author_slug,author_social_links,avatar_url,bio,tagline,role,rank_id,forum_reputation,is_banned,xp,bounty_balance,daily_streak,active_days_count,profile_visibility,email_notifications,created_at,updated_at" \
    "select u.id,
        case when $PUBLIC then u.name else 'User ' || u.id end,
        'user' || u.id || '@dev.invalid',
        u.created_at,
        '!',
        case when $PUBLIC then u.username else 'user' || u.id end,
        case when $PUBLIC then u.display_name end,
        case when $PUBLIC then u.author_slug end,
        case when $PUBLIC then u.author_social_links end,
        case when $PUBLIC then u.avatar_url end,
        case when $PUBLIC then u.bio end,
        case when $PUBLIC then u.tagline end,
        u.role, u.rank_id, u.forum_reputation, u.is_banned, u.xp, u.bounty_balance, u.daily_streak,
        u.active_days_count, u.profile_visibility, false, u.created_at, u.updated_at
     from users u order by u.id"

# Published on the site already; an address typed into the text is not carried over.
MAIL='[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}'
# The replacements sit in variables: bash strips quotes written inside ${c/a/b}.
CONTENT=",regexp_replace(content, '$MAIL', '[email]', 'g'),"
scrubbed() { local c; c="$(columns_of "$1")"; rows "$1" "$c" "select ${c/,content,/$CONTENT} from $1 where $2"; }
scrubbed threads  "deleted_at is null"
scrubbed posts    "deleted_at is null and thread_id in (select id from threads where deleted_at is null)"
scrubbed comments "status = 'approved'"
filtered polls        "thread_id is null or thread_id in (select id from threads where deleted_at is null)"
filtered poll_options "poll_id in (select id from polls where thread_id is null or thread_id in (select id from threads where deleted_at is null))"
filtered game_lists      "is_public and not is_draft"
filtered game_list_items "game_list_id in (select id from game_lists where is_public and not is_draft)"
filtered game_ratings    "not is_draft"

c="$(columns_of giveaways)"
rows giveaways "$c" "select ${c/,winner_id,/,null::bigint,} from giveaways"

# Tracking ids and the live chat go blank, or dev visits land in the real reports.
c="$(columns_of site_settings)"
VALUE=",case when key ~ '(analytics_id|gtm_id|indexnow_key|livechat|verification|contact_|address_)' then null else value end,"
rows site_settings "$c" "select ${c/,value,/$VALUE} from site_settings"

for t in $OWN; do filtered "$t" "user_id = $OWNER_ID"; done

"${DUMP[@]}" --section=post-data

cat <<'SQL'
-- Rows were copied by hand above, so put every sequence past its own table.
do $$ declare r record; begin
  for r in select t.relname t, a.attname col, s.oid::regclass::text s
             from pg_class s join pg_depend d on d.objid = s.oid and d.classid = 'pg_class'::regclass and d.refobjsubid > 0
             join pg_class t on t.oid = d.refobjid join pg_attribute a on a.attrelid = t.oid and a.attnum = d.refobjsubid
            where s.relkind = 'S' and s.relnamespace = 'public'::regnamespace
  loop execute format('select setval(%L, coalesce((select max(%I) from public.%I), 0) + 1, false)', r.s, r.col, r.t); end loop;
end $$;
-- The last line on purpose: the restore refuses a stream that does not end here.
create table public.dev_copy_complete as select now() as made_at;
SQL

echo "commit;" >&"${SNAP[1]}"
