#!/bin/bash
# Runs as `dev` on the dev box once the code has arrived: installs what the lock
# files ask for, only when they changed, and brings the database up to the code.
set -euo pipefail
cd /srv/techplay

changed() {   # changed <lock file> <stamp>
    local now; now="$(sha256sum "$1" | cut -d' ' -f1)"
    [ "$(cat "$2" 2>/dev/null || true)" = "$now" ] && return 1
    echo "$now" > "$2.next"
}

mkdir -p backend/storage/{app/public,logs,framework/{cache/data,sessions,views}} backend/bootstrap/cache

if changed backend/composer.lock .stamp-composer || [ ! -d backend/vendor ]; then
    echo "composer install..."
    (cd backend && composer install -q --no-interaction)
    mv .stamp-composer.next .stamp-composer 2>/dev/null || true
fi
if changed frontend/package-lock.json .stamp-npm || [ ! -d frontend/node_modules ]; then
    echo "npm ci..."
    (cd frontend && npm ci --no-audit --no-fund --loglevel=error)
    mv .stamp-npm.next .stamp-npm 2>/dev/null || true
fi

if changed backend/package-lock.json .stamp-npm-admin || [ ! -d backend/node_modules ]; then
    echo "npm ci (admin)..."
    (cd backend && npm ci --no-audit --no-fund --loglevel=error)
    mv .stamp-npm-admin.next .stamp-npm-admin 2>/dev/null || true
fi

# The admin's stylesheet is built from the classes its PHP and Blade files use,
# and without it every admin page is a 500. Not production's component cache:
# that would hide a resource added since.
find backend/resources backend/app/Filament backend/app/Providers/Filament -type f -print0 \
    | LC_ALL=C sort -z | xargs -0 sha256sum > .admin-sources
if changed .admin-sources .stamp-admin || [ ! -f backend/public/build/manifest.json ]; then
    echo "building the admin's styles..."
    (cd backend && npm run build --silent > /tmp/admin-build.log 2>&1) || { tail -n 20 /tmp/admin-build.log; exit 1; }
    mv .stamp-admin.next .stamp-admin 2>/dev/null || true
fi

cd backend
[ -L public/storage ] || php artisan storage:link -q
if psql "$(sed -n 's/^DB_PASSWORD=/postgresql:\/\/techplay:/p' .env)@127.0.0.1/techplay" -qAtc "select 1 from migrations limit 1" 2>/dev/null | grep -q 1; then
    # Not piped through grep: that would swallow a migration that failed.
    out="$(php artisan migrate --force --no-interaction 2>&1)" || { echo "$out"; exit 1; }
    case "$out" in *'Nothing to migrate'*) ;; *) echo "$out" ;; esac
fi
# A cached config would keep answering with yesterday's .env.
php artisan optimize:clear -q
