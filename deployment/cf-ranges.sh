#!/usr/bin/env bash
set -u
OUT=/etc/nginx/snippets/cloudflare-real-ip.conf
TMP=$(mktemp)
{
  echo "# Real visitor IPs, restored from Cloudflare. Generated $(date -u '+%Y-%m-%d %H:%M UTC')"
  echo "# by /usr/local/bin/techplay-cf-ranges. Do not edit by hand."
  curl -fsS --max-time 20 https://www.cloudflare.com/ips-v4 | sed 's/^/set_real_ip_from /; s/$/;/'; echo
  curl -fsS --max-time 20 https://www.cloudflare.com/ips-v6 | sed 's/^/set_real_ip_from /; s/$/;/'; echo
  echo "real_ip_header CF-Connecting-IP;"
  echo "real_ip_recursive on;"
} > "$TMP"

# Refuse to install a list that came back short: a failed fetch would otherwise
# leave nginx trusting nothing and logging proxy addresses again.
if [ "$(grep -c set_real_ip_from "$TMP")" -lt 15 ]; then
    logger -t techplay-cf-ranges "refused: only $(grep -c set_real_ip_from "$TMP") ranges fetched"
    rm -f "$TMP"; exit 1
fi

# Without the date line, which alone reloaded nginx every week.
if ! cmp -s <(grep -v '^#' "$TMP") <(grep -v '^#' "$OUT"); then
    cp "$TMP" "$OUT"
    nginx -t >/dev/null 2>&1 && systemctl reload nginx
    logger -t techplay-cf-ranges "updated to $(grep -c set_real_ip_from "$OUT") ranges"
fi
rm -f "$TMP"

# ── ufw ─────────────────────────────────────────────────────────────────────
#
# Ports 80 and 443 accept these ranges and nothing else, so a range Cloudflare
# adds and this file misses is a slice of visitors getting a refused connection
# — with nothing in any log to say why, because the packets never arrive. The
# nginx half of this file only mislabels an address; the ufw half decides who
# gets in, so it is the half that must not drift.
#
# Adds only. Removing a stale range is left to a person: a wrong deletion here
# closes the site, and Cloudflare retires ranges rarely enough that carrying a
# few dead ones costs nothing.
while read -r net; do
    [ -z "$net" ] && continue
    if ! ufw status | grep -qF "$net"; then
        ufw allow proto tcp from "$net" to any port 80,443 comment 'Cloudflare' >/dev/null 2>&1
        logger -t techplay-cf-ranges "ufw: dodan novi Cloudflare opseg $net"
    fi
done < <(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v4; echo; curl -fsS --max-time 20 https://www.cloudflare.com/ips-v6; echo)
# The `echo` matters: neither list ends its last line, so the last IPv4 range and
# the first IPv6 one were read as a single address that ufw refuses.
