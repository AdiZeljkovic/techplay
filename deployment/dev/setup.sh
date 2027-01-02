#!/bin/bash
# Turns a bare Ubuntu 24.04 container into the TechPlay dev box. Safe to repeat.
#
# Ubuntu 24.04 because production is: the same PostgreSQL 16 and Redis 7 come
# with it. PHP and Node are the versions production runs.
#
# Nothing here can reach production or a reader. Mail goes to a log, jobs run in
# the request, there is no scheduler, and every outside key is left empty: PayPal
# falls back to the sandbox, and Discord, IndexNow, Cloudflare and
# error reporting do nothing without theirs. PayPal is written
# out as empty rather than left out: their services take a string, not null.
set -euo pipefail

[ "$(hostname)" = techplay-dev ] || { echo "This only runs on techplay-dev." >&2; exit 1; }

IP="$(hostname -I | awk '{print $1}')"
ROOT=/srv/techplay
PUBLIC_HOST=techplay.adizeljkovic.com   # behind its own password; see the public entrance below
PROXY_HOST=192.168.0.27                 # Caddy, the only machine that may use that entrance
export DEBIAN_FRONTEND=noninteractive

if ! command -v php8.4 >/dev/null || ! command -v node >/dev/null || ! command -v composer >/dev/null; then
    apt-get update -q
    apt-get install -yq software-properties-common ca-certificates curl gnupg git rsync unzip nginx-light \
        redis-server postgresql-16 locales jq build-essential
    locale-gen en_US.UTF-8
    # The ppa:ondrej/php it used to come from is deprecated; this is the same maintainer's own repository.
    curl -fsSL https://packages.sury.org/debsuryorg-archive-keyring.deb -o /tmp/sury.deb
    dpkg -i /tmp/sury.deb
    rm /tmp/sury.deb
    gpg --show-keys --with-colons /usr/share/keyrings/debsuryorg-archive-keyring.gpg 2>/dev/null \
        | grep -q '^fpr:*15058500A0235D97F5D10063B188E2B695BD4743:' \
        || { echo "PHP: unexpected signing key." >&2; exit 1; }
    printf 'Types: deb\nURIs: https://packages.sury.org/php/\nSuites: noble\nComponents: main\nSigned-By: %s\n' \
        /usr/share/keyrings/debsuryorg-archive-keyring.gpg > /etc/apt/sources.list.d/php-sury.sources
    curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
    apt-get install -yq nodejs php8.4-{cli,fpm,pgsql,sqlite3,redis,gd,intl,mbstring,xml,curl,zip,bcmath,igbinary}
    curl -fsSL https://getcomposer.org/installer -o /tmp/composer-setup.php
    [ "$(curl -fsSL https://composer.github.io/installer.sig)" = "$(php -r 'echo hash_file("sha384", "/tmp/composer-setup.php");')" ]
    php /tmp/composer-setup.php --install-dir=/usr/local/bin --filename=composer
    rm /tmp/composer-setup.php
fi

dpkg -s libnginx-mod-http-js >/dev/null 2>&1 || { apt-get update -q; apt-get install -yq libnginx-mod-http-js; }   # the public entrance below

# FrankenPHP for `dev.ps1 -Octane`, from the repository production installs it
# from. The key is pinned: whoever holds it can put a binary on this box.
#
# The versions are production's (`dpkg -l | grep zts` there). When production is
# upgraded, change them here and run this script again.
FRANKENPHP="frankenphp=1.14.3+php84-1 php-zts-cli=8.4.29-1 php-zts-embed=8.4.29-1
    php-zts-apcu=5.2.0+php84-1 php-zts-igbinary=3.2.17+php84.27+ext~rc1-6 php-zts-msgpack=3.0.2+php84-1
    php-zts-redis=6.4.0+php84-1 php-zts-zip=1.22.8+php84.27+ext-7"
for p in bcmath gd intl pdo pdo-pgsql pdo-sqlite pgsql sqlite3; do FRANKENPHP="$FRANKENPHP php-zts-$p=8.4.29-1"; done
if [ "$(dpkg-query -W -f='${Version}' frankenphp 2>/dev/null)" != "$(sed -E 's/^frankenphp=([^ ]+).*/\1/;q' <<<"$FRANKENPHP")" ]; then    KEY=84C55642FCEBE5C81B8ECAF984A79E3970A7B254
    install -d -m 755 /etc/apt/keyrings
    curl -fsSL https://pkg.henderkes.com/api/packages/84/debian/repository.key -o /etc/apt/keyrings/static-php84.asc
    [ "$(gpg --show-keys --with-colons /etc/apt/keyrings/static-php84.asc 2>/dev/null | awk -F: '/^fpr/{print $10; exit}')" = "$KEY" ] \
        || { rm -f /etc/apt/keyrings/static-php84.asc; echo "FrankenPHP: unexpected signing key." >&2; exit 1; }
    echo "deb [signed-by=/etc/apt/keyrings/static-php84.asc] https://pkg.henderkes.com/api/packages/84/debian php-zts main" \
        > /etc/apt/sources.list.d/static-php84.list
    apt-get update -q
    apt-get purge -yq 'php-zts-*' frankenphp >/dev/null 2>&1 || true
    # shellcheck disable=SC2086  # one word per package, on purpose
    apt-get install -yq --allow-downgrades $FRANKENPHP
fi
cat > /etc/php-zts/conf.d/99-techplay.ini <<'CONF'
; The same limits as /etc/php-zts/conf.d/99-techplay.ini on production.
memory_limit = 128M
post_max_size = 16M
upload_max_filesize = 12M
CONF
# The package brings a web server of its own, on port 80, that nothing here uses.
systemctl disable -q --now frankenphp 2>/dev/null || true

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
    || sudo -u postgres createdb -O techplay -T template0 -E UTF8 --lc-collate=en_US.UTF-8 --lc-ctype=en_US.UTF-8 techplay

cat > "$ROOT/backend/.env" <<ENV
APP_NAME=TechPlay
APP_ENV=local
APP_KEY=$APP_KEY
APP_DEBUG=true
APP_URL=http://$IP:8000
FRONTEND_URL=http://$IP:3001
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
REVALIDATE_SECRET_TOKEN=$TOKEN
INTERNAL_API_TOKEN=$TOKEN
ANALYTICS_INGEST_TOKEN=$TOKEN
ENV

# The private address is the public one: Laravel builds image URLs from the host
# it was asked on, and one asked on 127.0.0.1 ends up in the reader's page.
cat > "$ROOT/frontend/.env.local" <<ENV
NEXT_DEV_HOST=$IP,$PUBLIC_HOST
NEXT_PUBLIC_API_URL=http://$IP:8000/api/v1
NEXT_PRIVATE_API_URL=http://$IP:8000/api/v1
NEXT_PUBLIC_STORAGE_URL=http://$IP:8000/storage
NEXT_PUBLIC_APP_URL=http://$IP:3000
NEXT_PUBLIC_TURNSTILE_ENABLED=false
# Empty would fall back to the live property, and visits here would be counted there.
NEXT_PUBLIC_GA_ID=G-DEVBOX00000
REVALIDATE_SECRET_TOKEN=$TOKEN
INTERNAL_API_TOKEN=$TOKEN
ANALYTICS_INGEST_URL=http://127.0.0.1:8000/api/v1/analytics/collect
ANALYTICS_INGEST_TOKEN=$TOKEN
ENV
chown dev:dev "$ROOT/backend/.env" "$ROOT/frontend/.env.local"
chmod 600 "$ROOT/backend/.env" "$ROOT/frontend/.env.local"

# --- web --------------------------------------------------------------------
# FPM by default: every request reads the code as it is on disk now. Octane, as
# in production, keeps the application in memory between requests; `dev.ps1
# -Octane` switches to it, to see what only shows up there.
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
; Production's limits. What needs more should fail here first.
php_admin_value[memory_limit] = 128M
php_admin_value[upload_max_filesize] = 12M
php_admin_value[post_max_size] = 16M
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

    # fpm.conf or octane.conf; techplay-mode moves the link.
    include /etc/nginx/techplay/current.conf;
}
CONF
install -d /etc/nginx/techplay
cat > /etc/nginx/techplay/fpm.conf <<'CONF'
location / {
    try_files $uri $uri/ /index.php?$query_string;
}
location = /index.php {
    include fastcgi_params;
    fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    fastcgi_pass unix:/run/php/dev.sock;
    fastcgi_read_timeout 120s;
}
CONF
cat > /etc/nginx/techplay/octane.conf <<'CONF'
location / {
    try_files $uri @octane;
}
location @octane {
    proxy_pass http://127.0.0.1:8001;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 120s;
}
CONF
[ -L /etc/nginx/techplay/current.conf ] || ln -s fpm.conf /etc/nginx/techplay/current.conf

# https://techplay.adizeljkovic.com, for looking at dev from outside the house.
# Cloudflare tunnel -> Caddy (LXC 101) -> here. A browser signs in once, for one
# hostname, so the site, the API and the admin share it, and the home addresses in
# what they send are rewritten to it on the way out. The apps go on believing they
# are at home; Next only has to know the name to accept it (NEXT_DEV_HOST).
#
# /_next/image is the exception, because its ?url= is fetched from in here, where
# the public name leads out to Cloudflare and back to the login. That one address
# is turned back into the home one on the way in.
#
# One password for all of it. Not plain basic auth: that and the site's own Bearer
# token are the same header, so every signed-in API call would be refused. Basic
# auth guards /__dev/login alone, which hands out a cookie the rest asks for. The
# cookie is a long random value; to sign every device out, delete GATE_COOKIE from
# /root/dev-secrets and run this again. Only Caddy may connect at all.
GATE_USER=techplay
grep -q '^GATE_PASS='   /root/dev-secrets || echo "GATE_PASS=$(openssl rand -hex 8 | sed 's/..../&-/g; s/-$//')" >> /root/dev-secrets
grep -q '^GATE_COOKIE=' /root/dev-secrets || echo "GATE_COOKIE=$(openssl rand -hex 32)" >> /root/dev-secrets
. /root/dev-secrets
echo "$GATE_USER:$(openssl passwd -6 "$GATE_PASS")" > /etc/nginx/techplay/gate.htpasswd
chown root:www-data /etc/nginx/techplay/gate.htpasswd
chmod 640 /etc/nginx/techplay/gate.htpasswd
# The plain exchange, for scripts, JSON and the admin.
cat > /etc/nginx/techplay/public-name.conf <<CONF
sub_filter_once off;
sub_filter_types application/json application/javascript text/javascript text/x-component;
sub_filter 'http://$IP:8000' 'https://$PUBLIC_HOST';
sub_filter 'http://$IP:3000' 'https://$PUBLIC_HOST';
sub_filter 'http://$IP:3001' 'https://$PUBLIC_HOST';
sub_filter 'http:\\/\\/$IP:8000' 'https:\\/\\/$PUBLIC_HOST';
sub_filter 'http:\\/\\/$IP:3000' 'https:\\/\\/$PUBLIC_HOST';
sub_filter 'http:\\/\\/$IP:3001' 'https:\\/\\/$PUBLIC_HOST';
sub_filter 'http%3A%2F%2F$IP%3A8000' 'https%3A%2F%2F$PUBLIC_HOST';
CONF
# A page carries its data as a React stream in which every long text is preceded
# by its length in bytes. The public name is nine characters longer than the home
# one, so exchanging it inside such a text cut the page off ("Connection closed").
# Here the length is written anew with the text.
cat > /etc/nginx/techplay/public-name.js <<'NJS'
const NAMES = [
    ['http://__IP__:8000', 'https://__HOST__'],
    ['http://__IP__:3000', 'https://__HOST__'],
    ['http://__IP__:3001', 'https://__HOST__'],
    ['http:\\/\\/__IP__:8000', 'https:\\/\\/__HOST__'],
    ['http:\\/\\/__IP__:3000', 'https:\\/\\/__HOST__'],
    ['http:\\/\\/__IP__:3001', 'https:\\/\\/__HOST__'],
    ['http%3A%2F%2F__IP__%3A8000', 'https%3A%2F%2F__HOST__'],
];
const OPEN = 'self.__next_f.push([1,"', CLOSE = '"])</script>';
// Rows that state their length: text, and the binary kinds. The rest end at a newline.
const SIZED = 'TAOobUSsLlGgMmV';
let held = [];

function named(text) {
    NAMES.forEach((n) => { text = text.split(n[0]).join(n[1]); });
    return text;
}

function flight(b) {
    const out = [];
    let i = 0;
    while (i < b.length) {
        const c = b.indexOf(':', i);
        if (c < 0) { out.push(b.subarray(i)); break; }
        const tag = String.fromCharCode(b[c + 1]);
        const comma = SIZED.indexOf(tag) < 0 ? -1 : b.indexOf(',', c);
        const size = comma < 0 ? NaN : parseInt(b.toString('utf8', c + 2, comma), 16);
        if (isNaN(size)) {
            const e = b.indexOf('\n', c), end = e < 0 ? b.length : e + 1;
            out.push(Buffer.from(named(b.toString('utf8', i, end))));
            i = end;
        } else {
            const end = comma + 1 + size;
            const body = tag === 'T' ? Buffer.from(named(b.toString('utf8', comma + 1, end))) : b.subarray(comma + 1, end);
            out.push(Buffer.from(b.toString('utf8', i, c + 2) + body.length.toString(16) + ','), body);
            i = end;
        }
    }
    return Buffer.concat(out);
}

// The page's pieces of the stream are joined, mended and put where the first was.
function page(html) {
    const rest = [], data = [];
    let i = 0, at = html.indexOf(OPEN);
    while (at >= 0) {
        const from = at + OPEN.length, to = html.indexOf(CLOSE, from);
        if (to < 0) { break; }
        rest.push(named(html.slice(i, from)));
        data.push(JSON.parse('"' + html.slice(from, to) + '"'));
        i = to;
        at = html.indexOf(OPEN, to);
    }
    if (!data.length) { return named(html); }
    const whole = JSON.stringify(flight(Buffer.from(data.join(''))).toString('utf8')).slice(1, -1)
        .split('<').join('\\u003c').split('>').join('\\u003e').split('&').join('\\u0026')
        .split('\u2028').join('\\u2028').split('\u2029').join('\\u2029');
    return rest[0] + whole + rest.slice(1).join('') + named(html.slice(i));
}

function kind(r) {
    const t = String(r.headersOut['Content-Type'] || '');
    if (t.indexOf('text/html') === 0) { return 'page'; }
    if (t.indexOf('text/x-component') === 0) { return 'flight'; }
    return /json|xml/.test(t) && t.indexOf('image/') !== 0 ? 'text' : '';
}

function head(r) {
    if (kind(r)) { delete r.headersOut['Content-Length']; }
}

function body(r, data, flags) {
    const k = kind(r);
    if (!k) { r.sendBuffer(data, flags); return; }
    if (data.length) { held.push(Buffer.from(data)); }
    if (!flags.last) { return; }
    const all = Buffer.concat(held);
    let done;
    try {
        done = k === 'flight' ? flight(all) : Buffer.from(k === 'page' ? page(all.toString('utf8')) : named(all.toString('utf8')));
    } catch (e) {
        r.error('public-name: ' + e.message);
        done = all;
    }
    r.sendBuffer(done, flags);
}

export default { head, body, page, flight };
NJS
sed -i "s/__IP__/$IP/g; s/__HOST__/$PUBLIC_HOST/g" /etc/nginx/techplay/public-name.js
install -m 600 /dev/null /etc/nginx/sites-available/techplay-public
cat > /etc/nginx/sites-available/techplay-public <<CONF
map_hash_bucket_size 128;   # the cookie does not fit the usual 64
map \$cookie_tp_dev \$tp_signed_in { default 0; "$GATE_COOKIE" 1; }
limit_req_zone \$http_cf_connecting_ip zone=tp_gate:1m rate=10r/m;
js_import tp_name from /etc/nginx/techplay/public-name.js;
map \$http_upgrade \$tp_connection { default upgrade; '' ''; }
# The built site answers here when there is one (techplay-build), and next dev
# when there is not. Only a file with a hash in its name may be kept: a dev
# script keeps its address when its code changes, and old code would meet new
# pages. private, because Cloudflare gives a public script four hours instead.
upstream techplay_front {
    server 127.0.0.1:3001;
    server 127.0.0.1:3000 backup;
}
map \$upstream_http_cache_control \$tp_keep {
    default "private, no-store";
    ~immutable "private, max-age=31536000, immutable";
}
# Next lets a cache show a page for a year while it fetches a newer one. Meant for
# a CDN, but a browser obeys it too, and would open last week's front page.
map \$upstream_http_cache_control \$tp_page {
    default \$upstream_http_cache_control;
    ~^s-maxage "private, max-age=0, stale-while-revalidate=60";
}
map \$args \$tp_image {
    default \$args;
    "~^(?<tp_a>.*url=)https%3A%2F%2F${PUBLIC_HOST//./\\.}(?<tp_b>%2F.*)\$" "\${tp_a}http%3A%2F%2F$IP%3A8000\${tp_b}";
}
server {
    listen 8080;
    allow $PROXY_HOST;
    deny all;

    # Caddy replaces X-Forwarded-Proto; this header is Cloudflare's own. The
    # password must not be asked for over plain http.
    if (\$http_cf_visitor ~ '"scheme":"http"') { return 301 https://$PUBLIC_HOST\$request_uri; }

    client_max_body_size 40m;
    add_header X-Robots-Tag "noindex, nofollow" always;

    proxy_http_version 1.1;
    proxy_read_timeout 120s;
    proxy_buffers 16 64k;
    proxy_buffer_size 64k;

    absolute_redirect off;
    proxy_redirect http://$IP:8000/ /;
    proxy_redirect http://$IP:3000/ /;
    proxy_redirect http://$IP:3001/ /;

    # try_files and not return: nginx runs return before it asks for the password.
    location = /__dev/login {
        limit_req zone=tp_gate burst=8 nodelay;
        limit_req_status 429;
        auth_basic "TechPlay dev";
        auth_basic_user_file /etc/nginx/techplay/gate.htpasswd;
        try_files /nothing-here @signed_in;
    }
    location @signed_in {
        add_header X-Robots-Tag "noindex, nofollow" always;
        add_header Cache-Control "no-store" always;
        add_header Set-Cookie "tp_dev=$GATE_COOKIE; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax" always;
        return 302 /;
    }

    location = /_next/image {
        if (\$tp_signed_in = 0) { return 302 /__dev/login; }
        proxy_set_header Host $IP:3000;
        proxy_pass http://techplay_front/_next/image?\$tp_image;
    }

    # The admin signs the data it sends and refuses it when an address in it was
    # swapped, so it is told its public name instead. What it still takes from
    # APP_URL (pictures) is swapped only where it is not signed: plain on a page,
    # escaped once in an answer.
    location ~ ^/(admin|admin-preview|livewire[^/]*|techplay-logo-ink\.png)(/|\$) {
        if (\$tp_signed_in = 0) { return 302 /__dev/login; }
        proxy_set_header Host techplay.adizeljkovic.com;
        proxy_set_header X-Forwarded-Host techplay.adizeljkovic.com;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Accept-Encoding '';
        proxy_set_header X-Real-IP \$http_cf_connecting_ip;
        set \$tp_escaped 'http:\/\/$IP:8000/-';
        set \$tp_escaped_site 'http:\/\/$IP:3001/-';
        if (\$uri ~ ^/livewire) { set \$tp_escaped 'http:\/\/$IP:8000'; set \$tp_escaped_site 'http:\/\/$IP:3001'; }
        sub_filter_once off;
        sub_filter_types application/json;
        sub_filter 'http://$IP:8000' 'https://techplay.adizeljkovic.com';
        sub_filter \$tp_escaped 'https:\/\/techplay.adizeljkovic.com';
        sub_filter 'http://$IP:3001' 'https://techplay.adizeljkovic.com';
        sub_filter \$tp_escaped_site 'https:\/\/techplay.adizeljkovic.com';
        proxy_pass http://127.0.0.1:8000;
    }
    # nginx drops the outer proxy_set_header lines as soon as a location has one
    # of its own, so each location states the full set.
    location ~ ^/(api/v1|filament|sanctum|storage|build|css|js|fonts)(/|\$) {
        if (\$tp_signed_in = 0) { return 302 /__dev/login; }
        proxy_set_header Host $IP:8000;
        proxy_set_header Origin http://$IP:3000;
        proxy_set_header Accept-Encoding '';
        proxy_set_header X-Real-IP \$http_cf_connecting_ip;
        include /etc/nginx/techplay/public-name.conf;
        proxy_pass http://127.0.0.1:8000;
    }
    # Browsers ask for this without the cookie, on every page: behind the gate it
    # used up the login attempts.
    location = /manifest.json { proxy_pass http://techplay_front; }
    location ^~ /_next/ {
        add_header Cache-Control \$tp_keep always;
        add_header X-Robots-Tag "noindex, nofollow" always;
        proxy_hide_header Cache-Control;
        if (\$tp_signed_in = 0) { return 302 /__dev/login; }
        proxy_set_header Host $IP:3000;
        proxy_set_header Origin http://$IP:3000;
        proxy_set_header Referer http://$IP:3000/;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \$tp_connection;
        proxy_set_header Accept-Encoding '';
        include /etc/nginx/techplay/public-name.conf;
        proxy_pass http://techplay_front;
    }
    location / {
        if (\$tp_signed_in = 0) { return 302 /__dev/login; }
        proxy_set_header Host $IP:3000;
        proxy_set_header Origin http://$IP:3000;
        proxy_set_header Referer http://$IP:3000/;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \$tp_connection;
        proxy_set_header Accept-Encoding '';
        proxy_hide_header Cache-Control;
        add_header Cache-Control \$tp_page always;
        # nginx drops the server's own add_header lines once a location has one
        add_header X-Robots-Tag "noindex, nofollow" always;
        js_header_filter tp_name.head;
        js_body_filter tp_name.body buffer_type=buffer;
        proxy_pass http://techplay_front;
    }
}
CONF
ln -sf /etc/nginx/sites-available/techplay-public /etc/nginx/sites-enabled/techplay-public

# Production's command with two workers instead of eight: enough to keep state
# between requests, and few enough that the next request is likely to meet it.
cat > /etc/systemd/system/techplay-octane.service <<CONF
[Unit]
Description=TechPlay API on Octane (only while dev.ps1 -Octane asks for it)
After=network.target postgresql.service redis-server.service

[Service]
User=dev
WorkingDirectory=$ROOT/backend
ExecStart=/usr/bin/php artisan octane:start --server=frankenphp --host=127.0.0.1 --port=8001 --admin-port=2019 --workers=2 --max-requests=500
Restart=on-failure
RestartSec=2
TimeoutStopSec=10
CONF

cat > /usr/local/bin/techplay-mode <<'MODE'
#!/bin/bash
# techplay-mode fpm|octane - which of the two answers on :8000.
set -euo pipefail
case "${1:-}" in
    fpm) ;;
    octane)
        systemctl restart techplay-octane
        for i in $(seq 40); do
            curl -s -o /dev/null -m 5 http://127.0.0.1:8001/api/v1/system/status && break
            [ "$i" = 40 ] && { journalctl -u techplay-octane -n 20 --no-pager >&2; exit 1; }
            sleep 0.5
        done ;;
    *) echo "techplay-mode fpm|octane" >&2; exit 2 ;;
esac
ln -sfn "$1.conf" /etc/nginx/techplay/current.conf
nginx -t -q && systemctl reload nginx
# A reload returns before nginx has let go of the old configuration, so Octane
# stays up a moment longer or the first requests find nobody there.
[ "$1" = octane ] || { sleep 1; systemctl stop techplay-octane; }
echo "API runs on $1."
MODE
chmod 755 /usr/local/bin/techplay-mode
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
# always: when Turbopack panics it exits with 0, which on-failure takes for a clean stop
Restart=always
RestartSec=3
# The box has 6 GB and shares its host with other services.
MemoryMax=4G

[Install]
WantedBy=multi-user.target
CONF

# The site as readers will get it: built, on 3001, and what the domain shows.
# next dev compiles pages as they are opened and sends its code again on every
# click, so it says nothing about speed.
cat > /etc/systemd/system/techplay-live.service <<CONF
[Unit]
Description=TechPlay frontend (built)
After=network.target nginx.service php8.4-fpm.service postgresql.service
ConditionPathExists=$ROOT-live/.next/BUILD_ID

[Service]
User=dev
WorkingDirectory=$ROOT-live
ExecStart=/usr/bin/npx next start --hostname 0.0.0.0 --port 3001
Environment=NEXT_TELEMETRY_DISABLED=1
Restart=always
RestartSec=3
MemoryMax=1500M

[Install]
WantedBy=multi-user.target
CONF

cat > /usr/local/bin/techplay-build <<'BUILD'
#!/bin/bash
# Builds what is in /srv/techplay/frontend and puts it on the domain. The old
# build keeps answering until the new one is ready, and stays if this one fails.
set -euo pipefail
src=/srv/techplay/frontend live=/srv/techplay-live new=/srv/techplay-live.new
rm -rf "$new"; install -d -o dev -g dev "$new"
sudo -u dev bash -c "tar -C $src -cf - --exclude=./.next --exclude=./node_modules . | tar -xf - -C $new && cp -al $src/node_modules $new/node_modules"
# Two compilers do not fit in 6 GB.
systemctl stop techplay-next
trap 'systemctl start techplay-next' EXIT
if ! sudo -u dev env HOME=/home/dev NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=3072 \
        npm --prefix "$new" run build > /tmp/techplay-build.log 2>&1; then
    tail -n 30 /tmp/techplay-build.log; rm -rf "$new"; exit 1
fi
# A tab opened before this still asks for the previous build's files.
if [ -d "$live/.next/static" ]; then
    find "$live/.next/static" -type f -mtime +3 -delete
    sudo -u dev cp -a --update=none "$live/.next/static/." "$new/.next/static/" || true
fi
rm -rf "$live.old"; [ -d "$live" ] && mv "$live" "$live.old"
mv "$new" "$live"
systemctl restart techplay-live
rm -rf "$live.old"
echo "Built $(cat $live/.next/BUILD_ID)"
BUILD
chmod 755 /usr/local/bin/techplay-build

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
systemctl enable -q postgresql redis-server php8.4-fpm nginx techplay-next techplay-live
echo "Dev box ready at http://$IP:3000"
