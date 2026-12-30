#!/usr/bin/env bash
# TechPlay frontend deploy — the chunk-survival edition.
#
# Every `next build` mints new hashed chunk names and deletes the old ones,
# while browsers and CDNs keep serving HTML that still asks for yesterday's
# hashes — the ChunkLoadError / text-plain-CSS breakage after every deploy.
# The fix: archive each build's static chunks and merge the archive back
# into the fresh build. Hashed names never collide, so old and new coexist,
# and any stale HTML in the wild still finds its files.
#
# Usage (on the server): bash /var/www/techplay/deployment/deploy_frontend.sh
set -euo pipefail

FRONT=/var/www/techplay/frontend
ARCHIVE="$FRONT/.static-archive"

cd "$FRONT"

# Build and pm2 belong to whoever owns this tree; nginx and the Cloudflare token
# belong to root. Since 28.08.2026 those are two different users, so each step
# says which one it needs instead of assuming the invoker is right for all of
# them. A `next build` run as root leaves a root-owned .next in a techplay tree,
# and the failure that causes is silent until the next restart.
#
# The directory's own owner is the reference, the same way step 3a already does
# it — nothing to configure, and it stays correct if ownership changes again.
run_as_owner() {
    local owner
    owner=$(stat -c '%U' "$FRONT" 2>/dev/null || echo "")

    if [ -z "$owner" ] || [ "$(id -un)" = "$owner" ]; then
        bash -lc "cd '$FRONT' && $1"
    else
        sudo -u "$owner" -H bash -lc "cd '$FRONT' && $1"
    fi
}

# 1. Preserve the current build's chunks before they are clobbered.
if [ -d .next/static ]; then
    mkdir -p "$ARCHIVE"
    cp -r .next/static/. "$ARCHIVE/" 2>/dev/null || true
fi

# 2. Fresh build.
# Next keeps fetched data in .next/cache between builds, so a rebuild alone does
# not pick up anything edited in the admin panel — titles and descriptions kept
# serving their old values through two deploys on 17 Aug 2026 before anybody
# worked out why. The static chunk archive above is a different directory and is
# untouched by this.
#
# The running server writes into this directory. An `rm -rf` that meets a file
# created mid-walk fails with "Directory not empty" and, under `set -e`, ends
# the deploy before the build. That is how the first frontend deploy of the
# redesign stopped on 30 Dec 2026: the backend's cache had just been emptied and
# the old site was refetching everything. Renaming takes the directory out from
# under the server in one step; what it writes afterwards is fresh by definition.
rm -rf .next/cache/fetch-cache.gone.* 2>/dev/null || true
if [ -d .next/cache/fetch-cache ]; then
    GONE=".next/cache/fetch-cache.gone.$$"
    if mv .next/cache/fetch-cache "$GONE" 2>/dev/null; then
        rm -rf "$GONE" 2>/dev/null || { sleep 2; rm -rf "$GONE" || echo "fetch-cache: leftover in $GONE, removed on the next deploy"; }
    else
        rm -rf .next/cache/fetch-cache 2>/dev/null || { sleep 2; rm -rf .next/cache/fetch-cache; }
    fi
fi

run_as_owner "npm install --no-audit --no-fund"

# 2a. A copy of the live build, taken before `next build` starts deleting it.
#
# `next build` clears `.next` in place before it compiles anything, while the
# running server is still serving out of it. On 28.10.2026 the build died in
# that clear — ENOTEMPTY on .next/server/app/latest.segments, because the live
# server was writing a revalidated /latest into the directory the build was
# emptying — and by then `.next/static` and BUILD_ID were already gone.
# `set -e` stopped the script before step 3 could put the chunks back, so every
# stylesheet and script on the live site answered 500 until they were restored
# by hand; a restart of the old server in that state would not have come up.
#
# Hard links, so the copy costs no space and is near instant. Outside this tree
# on purpose: Tailwind's scanner reads anything under frontend/ that .gitignore
# does not exclude (see .static-archive in docs §13). The cache is left out — a
# failed build does not touch it — and so is a `.next` with no BUILD_ID, which
# is a broken build: keeping the last good copy beats replacing it with that.
SNAPSHOT=/var/www/.techplay-build-snapshots/next.prev
if [ -f .next/BUILD_ID ]; then
    rm -rf "$SNAPSHOT"
    mkdir -p "$SNAPSHOT"
    find .next -mindepth 1 -maxdepth 1 ! -name cache -exec cp -al {} "$SNAPSHOT/" \; \
        || echo "  (snimak .next mozda nepotpun — zivi server je pisao u njega)"
fi

# Put the snapshot back as the live `.next`, keeping the cache the failed build
# left alone. Two renames rather than a delete-then-copy, so the window with no
# `.next` at all is the gap between them and not the length of a copy.
restore_snapshot() {
    if [ ! -f "$SNAPSHOT/BUILD_ID" ]; then
        echo "  Nema ispravnog snimka — .next ostaje kako ga je build ostavio."
        return
    fi

    rm -rf .next.restore .next.failed
    cp -al "$SNAPSHOT" .next.restore
    if [ -d .next/cache ]; then mv .next/cache .next.restore/cache; fi
    if [ -e .next ]; then mv .next .next.failed; fi
    mv .next.restore .next
    chown -R "$(stat -c '%U:%G' "$FRONT")" .next 2>/dev/null || true
    rm -rf .next.failed 2>/dev/null || true

    echo "  .next vracen iz snimka — zivi sajt i dalje radi na prethodnom buildu."
}

# 2b. Build, with one more try for the race above and a way back if it fails.
#
# The retry is for ENOTEMPTY only: it is a collision with the live server, not a
# fault in the code, and the next attempt clears what the first one left. Any
# other failure is a real one and is not retried — a compile error fails the
# same way twice, a minute later.
BUILD_LOG=$(mktemp)
built=0
for attempt in 1 2; do
    if run_as_owner "npm run build" 2>&1 | tee "$BUILD_LOG"; then
        built=1
        break
    fi

    grep -q 'ENOTEMPTY' "$BUILD_LOG" || break
    [ "$attempt" -eq 1 ] && echo "Build je pao na ENOTEMPTY (zivi server je pisao u .next) — jos jedan pokusaj."
done
rm -f "$BUILD_LOG"

if [ "$built" -ne 1 ]; then
    echo
    echo "NEUSPJEH: next build nije prosao."
    restore_snapshot
    echo "  pm2 NIJE restartovan; stari proces i dalje sluzi stari build."
    exit 1
fi

# 3. Resurrect prior chunks alongside the new ones (-n: never overwrite new).
if [ -d "$ARCHIVE" ]; then
    cp -rn "$ARCHIVE/." .next/static/ 2>/dev/null || true
fi

# 3a. Make every one of them readable by whoever serves them.
#
# Precaution, not a diagnosis. A restored chunk arrives owned by whoever ran
# this script, and if that is not the user pm2 runs as, the file cannot be
# opened by the process that has to serve it. That was offered once as the
# explanation for chunks answering 500 and it was wrong — `ls` showed the files
# simply absent. The line stays because it costs nothing and closes a real hole;
# it is not evidence of anything.
#
# The directory's own owner is the reference, so this needs no configuration.
OWNER=$(stat -c '%U:%G' "$FRONT" 2>/dev/null || echo "")
if [ -n "$OWNER" ]; then
    chown -R "$OWNER" .next/static 2>/dev/null || true
fi
chmod -R u+rwX,go+rX .next/static 2>/dev/null || true

# 4. Old chunks earn retirement after a week — nobody's tab lives longer.
find "$ARCHIVE" -type f -mtime +7 -delete 2>/dev/null || true
find "$ARCHIVE" -type d -empty -delete 2>/dev/null || true

# 5. Serve it. pm2 is per-user: root's daemon is empty since the split, so this
# has to be the owner's or it silently starts nothing at all.
run_as_owner "pm2 restart techplay-frontend"

PROBE_BASE="${PROBE_BASE:-http://127.0.0.1:3000}"

# 5a. Wait for it to actually be listening.
#
# The check below used to run the instant pm2 returned, which is several
# seconds before Next accepts a connection — so it reported every page as
# unreachable and failed a deploy that had in fact worked. A failing check that
# cries wolf is worse than no check: the next real failure gets ignored.
echo -n "Cekam da se digne"
ready=0
for _ in $(seq 1 60); do
    if curl -fsS -o /dev/null --max-time 3 "$PROBE_BASE/" 2>/dev/null; then
        ready=1
        break
    fi
    echo -n "."
    sleep 1
done
echo

if [ "$ready" -ne 1 ]; then
    echo "NEUSPJEH: server se nije digao za 60s. Vracam prethodni build."
    run_as_owner "pm2 logs techplay-frontend --lines 40 --nostream" 2>&1 | tail -40 || true

    # Do 30.12.2026. je skripta ovdje samo izlazila, a sajt ostajao na buildu
    # koji se ne dize — dakle ugasen, dok neko rucno ne vrati stari. Snimak od
    # prije builda je jos tu (korak 2a): vraca se, i server se dize na njemu.
    #
    # Ne pomaze kad build nije krivac (zavisnosti koje je npm install upravo
    # promijenio, .env): tada ne ustaje ni stari, i poruka ispod to kaze.
    restore_snapshot
    run_as_owner "pm2 restart techplay-frontend" || true

    back=0
    for _ in $(seq 1 60); do
        if curl -fsS -o /dev/null --max-time 3 "$PROBE_BASE/" 2>/dev/null; then
            back=1
            break
        fi
        sleep 1
    done

    if [ "$back" -eq 1 ]; then
        echo "  Sajt opet radi, na PRETHODNOM buildu. Novi nije objavljen."
    else
        echo "  NI PRETHODNI BUILD SE NE DIZE — sajt je ugasen."
        echo "  pm2 logs techplay-frontend --lines 80 --nostream"
    fi
    exit 1
fi

# 5b. Drop the edge cache in front of the game pages.
#
# nginx holds /games/* for an hour (deployment/nginx-games-cache.conf). Without
# this, a deploy that changes how a game page renders reaches nobody until that
# hour is up — the archive above means the stale HTML still *works*, which is
# worse in its way: nothing breaks, so nothing tells you the new build is not
# being served.
#
# Deliberately after the readiness check. Emptying the cache while the server
# is still coming up would refill it with whatever a half-started Next answers.
CACHE=/var/cache/nginx/techplay
if [ -d "$CACHE" ]; then
    before=$(du -sh "$CACHE" 2>/dev/null | cut -f1)
    find "$CACHE" -type f -delete 2>/dev/null || true

    # And then restart nginx, which is the half this was missing.
    #
    # Deleting the files does not tell nginx they are gone: the key index lives
    # in a shared memory zone owned by the master process, and it survives a
    # reload. So after every frontend deploy the cache manager spent hours
    # trying to evict entries that were no longer on disk, one `[crit] unlink()
    # failed` per entry — 5,413 of them in the four hours after the deploy on
    # 18.08.2026, on a cache holding 21,589 files.
    #
    # A restart rebuilds the zone from what is actually there. It costs well
    # under a second, and this script has already waited for the new frontend to
    # answer before reaching this line.
    #
    # But never onto a configuration nginx would refuse. A reload that fails
    # leaves the old one running; a restart that fails leaves nothing running.
    if nginx -t >/dev/null 2>&1; then
        systemctl restart nginx
        echo "Ispraznjen nginx kes za /games/ (bilo: ${before:-?}) i nginx restartovan"
    else
        echo "UPOZORENJE: nginx -t ne prolazi, pa nginx NIJE restartovan (radi dalje na staroj konfiguraciji)."
        echo "  Kes je ispraznjen. Pokreni 'nginx -t', popravi sta javi, pa: systemctl restart nginx"
    fi
fi

# 5c. And the one in front of that.
#
# Cloudflare holds HTML for as long as the origin's s-maxage says — an hour on
# most pages. Without this, a deploy is invisible to visitors for that hour
# while every check run from the server says it worked, because the server sees
# its own origin. Five titles were verified fixed at the origin and still wrong
# in a browser for exactly this reason.
#
# Optional by design: the token lives at /root/.cf_token, outside the repo, and
# the deploy carries on without it rather than failing. Zone is techplay.gg.
CF_TOKEN_FILE=/root/.cf_token
CF_ZONE=a528af7dc34924b77b38cf8fa2dc29cf
if [ -r "$CF_TOKEN_FILE" ]; then
    cf_token=$(tr -d ' \t\r\n"'"'" < "$CF_TOKEN_FILE" | sed 's/^CF_TOKEN=//')
    purge=$(curl -s -X POST \
        "https://api.cloudflare.com/client/v4/zones/${CF_ZONE}/purge_cache" \
        -H "Authorization: Bearer ${cf_token}" \
        -H "Content-Type: application/json" \
        --data '{"purge_everything":true}' || true)
    case "$purge" in
        *'"success":true'*) echo "Cloudflare kes ocisten." ;;
        *)                  echo "Cloudflare purge nije uspio (deploy se nastavlja): ${purge:0:160}" ;;
    esac
else
    echo "Nema $CF_TOKEN_FILE — Cloudflare kes NIJE ociscen."
    echo "  Izmjene ce se vidjeti tek kad istekne s-maxage (do sat vremena),"
    echo "  ili rucno: Cloudflare -> Caching -> Purge Everything."
fi

# 6. Ask the running server what it thinks it needs, then check it is there.
#
# The archive above protects HTML already in the wild. It does not protect
# against the server itself emitting a filename that is not on disk — which is
# exactly what happened to the forum thread page: every other route asked for
# chunks that returned 200, and that one route asked for a route-level
# stylesheet that returned 404, so the page rendered half-unstyled on every
# direct load. Nothing failed; the deploy said "gotov" and the page was broken.
#
# So the deploy now reads the pages back and follows every asset they name.
echo
echo "Provjera: prati sve sto stranice traze."

PROBE_PATHS=(/ /news /reviews /games /calendar /lists /settings /gw2)

# One real article — a route with its own chunks, and one a synthetic list of
# paths would never cover.
article=$(curl -fsS "$PROBE_BASE/news" 2>/dev/null | grep -o '/news/[a-z0-9-]\{12,\}' | head -1 || true)
[ -n "$article" ] && PROBE_PATHS+=("$article")

missing=0
for path in "${PROBE_PATHS[@]}"; do
    html=$(curl -fsS "$PROBE_BASE$path" 2>/dev/null || true)
    [ -z "$html" ] && { echo "  !! $path se ne ucitava"; missing=$((missing + 1)); continue; }

    for asset in $(printf '%s' "$html" | grep -o '/_next/static/[a-zA-Z0-9._/-]*\.\(css\|js\)' | sort -u); do
        code=$(curl -s -o /dev/null -w '%{http_code}' "$PROBE_BASE$asset")
        [ "$code" = "200" ] && continue

        missing=$((missing + 1))
        file="$FRONT/.next/${asset#/_next/}"

        # 404 and 500 are different faults and want different answers, so say
        # which one this is rather than leaving it to be guessed.
        if [ ! -f "$file" ]; then
            echo "  !! $path trazi $asset -> $code (fajla nema na disku)"
        elif [ ! -r "$file" ]; then
            echo "  !! $path trazi $asset -> $code (fajl postoji ali se ne moze citati: $(stat -c '%U:%G %a' "$file"))"
        else
            echo "  !! $path trazi $asset -> $code (fajl je citljiv — pogledaj pm2 logs techplay-frontend)"
        fi
    done
done

if [ "$missing" -gt 0 ]; then
    echo
    echo "NEUSPJEH: $missing resursa koje stranice traze se ne posluzuje."
    echo "Stranica ce pasti na ChunkLoadError. Redom:"
    echo "  1. cist build:  rm -rf $FRONT/.next && bash \$0"
    echo "  2. ako i dalje: pm2 logs techplay-frontend --lines 40 --nostream"
    echo
    echo "NE brisi $ARCHIVE osim ako ti drugo ne uspije — to je jedino sto"
    echo "cuva stare chunkove za ljude koji bas sada imaju otvorenu stranicu."
    exit 1
fi

echo "  sve trazeno postoji."
echo
echo "Deploy gotov — stari chunkovi prezivljavaju 7 dana, ChunkLoadError vise nema."
