#!/bin/bash
# Turns a bare Ubuntu 24.04 container into the TechPlay dev box. Safe to repeat.
#
# Ubuntu 24.04 because production is: the same PostgreSQL 16 and Redis 7 come
# with it. PHP and Node are the versions production runs.
#
# Nothing here can reach production or a reader. Mail goes to a log, jobs run in
# the request, there is no scheduler, and every outside key is left empty: PayPal
# falls back to the sandbox, and Discord, IndexNow, Telegram, Cloudflare and
# error reporting do nothing without theirs. PayPal, Groq and Blizzard are written
# out as empty rather than left out: their services take a string, not null.
set -euo pipefail

[ "$(hostname)" = techplay-dev ] || { echo "This only runs on techplay-dev." >&2; exit 1; }

IP="$(hostname -I | awk '{print $1}')"
ROOT=/srv/techplay
export DEBIAN_FRONTEND=noninteractive

if ! command -v php8.4 >/dev/null || ! command -v node >/dev/null || ! command -v composer >/dev/null; then
    apt-get update -q
    apt-get install -yq software-properties-common ca-certificates curl gnupg git rsync unzip nginx-light \
        redis-server postgresql-16 locales jq build-essential
    locale-gen en_US.UTF-8
    add-apt-repository -y ppa:ondrej/php
    curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
    apt-get install -yq nodejs php8.4-{cli,fpm,pgsql,sqlite3,redis,gd,intl,mbstring,xml,curl,zip,bcmath,igbinary}
    curl -fsSL https://getcomposer.org/installer -o /tmp/composer-setup.php
    [ "$(curl -fsSL https://composer.github.io/installer.sig)" = "$(php -r 'echo hash_file("sha384", "/tmp/composer-setup.php");')" ]
    php /tmp/composer-setup.php --install-dir=/usr/local/bin --filename=composer
    rm /tmp/composer-setup.php
fi

# One ordinary user owns the code and runs all of it, unlike production's split:
# here the same person edits, builds and serves.
id dev >/dev/null 2>&1 || useradd -m -s /bin/bash dev
install -d -o dev -g dev -m 700 /home/dev/.ssh
install -o dev -g dev -m 600 /root/.ssh/authorized_keys /home/dev/.ssh/authorized_keys
install -d -o dev -g dev "$ROOT" "$ROOT/backend" "$ROOT/frontend"

# --- secrets that exist only here -------------------------------------------
if [ ! -f /root/dev-secrets ]; then
    umask 077
    { echo "DB_PASS=$(openssl rand -hex 16)"
      echo "APP_KEY=base64:$(openssl rand -base64 32)"
      echo "TOKEN=$(openssl rand -hex 24)"
      echo "LOGIN_PASS=$(openssl rand -hex 6)"; } > /root/dev-secrets
    umask 022
fi
. /root/dev-secrets

cd /
sudo -u postgres psql -qAt <<SQL
do \$\$ begin
  if not exists (select 1 from pg_roles where rolname = 'techplay') then create role techplay login; end if;
end \$\$;
alter role techplay password '$DB_PASS';
SQL
sudo -u postgres psql -qAtc "select 1 from pg_database where datname='techplay'" | grep -q 1 \
    || sudo -u postgres createdb -O techplay techplay

cat > "$ROOT/backend/.env" <<ENV
APP_NAME=TechPlay
APP_ENV=local
APP_KEY=$APP_KEY
APP_DEBUG=true
APP_URL=http://$IP:8000
FRONTEND_URL=http://$IP:3000
LOG_CHANNEL=daily
LOG_LEVEL=debug
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=techplay
DB_USERNAME=techplay
DB_PASSWORD=$DB_PASS
REDIS_CLIENT=phpredis
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
CACHE_STORE=redis
SESSION_DRIVER=file
SESSION_SECURE_COOKIE=false
QUEUE_CONNECTION=sync
BROADCAST_CONNECTION=log
MAIL_MAILER=log
MAIL_FROM_ADDRESS=dev@dev.invalid
MAIL_FROM_NAME="TechPlay dev"
FILESYSTEM_DISK=public
TURNSTILE_ENABLED=false
PAYPAL_MODE=sandbox
PAYPAL_CLIENT_ID=
PAYPAL_SECRET=
GROQ_API_KEY=
BLIZZARD_CLIENT_ID=
BLIZZARD_CLIENT_SECRET=
REVALIDATE_SECRET_TOKEN=$TOKEN
INTERNAL_API_TOKEN=$TOKEN
ANALYTICS_INGEST_TOKEN=$TOKEN
ENV

cat > "$ROOT/frontend/.env.local" <<ENV
NEXT_DEV_HOST=$IP
NEXT_PUBLIC_API_URL=http://$IP:8000/api/v1
NEXT_PRIVATE_API_URL=http://127.0.0.1:8000/api/v1
NEXT_PUBLIC_STORAGE_URL=http://$IP:8000/storage
NEXT_PUBLIC_APP_URL=http://$IP:3000
NEXT_PUBLIC_TURNSTILE_ENABLED=false
REVALIDATE_SECRET_TOKEN=$TOKEN
INTERNAL_API_TOKEN=$TOKEN
ANALYTICS_INGEST_URL=http://127.0.0.1:8000/api/v1/analytics/collect
ANALYTICS_INGEST_TOKEN=$TOKEN
ENV
chown dev:dev "$ROOT/backend/.env" "$ROOT/frontend/.env.local"
chmod 600 "$ROOT/backend/.env" "$ROOT/frontend/.env.local"

# --- web --------------------------------------------------------------------
# FPM rather than Octane: every request reads the code as it is on disk now.
cat > /etc/php/8.4/fpm/pool.d/www.conf <<'CONF'
[www]
user = dev
group = dev
listen = /run/php/dev.sock
listen.owner = www-data
listen.group = www-data
pm = dynamic
pm.max_children = 8
pm.start_servers = 2
pm.min_spare_servers = 1
pm.max_spare_servers = 3
php_admin_value[memory_limit] = 256M
php_admin_value[upload_max_filesize] = 32M
php_admin_value[post_max_size] = 40M
CONF

cat > /etc/nginx/sites-available/techplay-dev <<'CONF'
server {
    listen 8000 default_server;
    root /srv/techplay/backend/public;
    index index.php;
    client_max_body_size 40m;

    # Uploads made here are served from here. Everything the copied database
    # mentions is still only on the live site, so it is fetched from there.
    location ^~ /storage/ {
        try_files $uri @live;
    }
    location @live {
        return 302 https://api-beta.techplay.gg$request_uri;
    }

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }
    location = /index.php {
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
        fastcgi_pass unix:/run/php/dev.sock;
        fastcgi_read_timeout 120s;
    }
}
CONF
rm -f /etc/nginx/sites-enabled/default
ln -sf ../sites-available/techplay-dev /etc/nginx/sites-enabled/techplay-dev

cat > /etc/systemd/system/techplay-next.service <<CONF
[Unit]
Description=TechPlay frontend (next dev)
After=network.target nginx.service php8.4-fpm.service postgresql.service

[Service]
User=dev
WorkingDirectory=$ROOT/frontend
ExecStart=/usr/bin/npm run dev -- --hostname 0.0.0.0 --port 3000
Environment=NEXT_TELEMETRY_DISABLED=1
Restart=on-failure
RestartSec=3
# The box has 6 GB and shares its host with other services.
MemoryMax=4G

[Install]
WantedBy=multi-user.target
CONF

cat > /etc/postgresql/16/main/conf.d/dev.conf <<'CONF'
shared_buffers = 512MB
maintenance_work_mem = 256MB
work_mem = 16MB
# A copy that can be made again in minutes does not need to survive a power cut.
synchronous_commit = off
CONF

nginx -t -q
systemctl daemon-reload
systemctl restart postgresql php8.4-fpm nginx
systemctl enable -q postgresql redis-server php8.4-fpm nginx techplay-next
echo "Dev box ready at http://$IP:3000"
