#!/usr/bin/env bash
set -u
OUT=/etc/nginx/snippets/cloudflare-real-ip.conf
TMP=$(mktemp)

# Fetched once, for both halves below. Neither list ends its last line, so each
# is given one: without it the last IPv4 range and the first IPv6 one were read
# as a single address that ufw refuses.
V4=$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v4 || true)
V6=$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v6 || true)
RANGES=$(printf '%s\n%s\n' "$V4" "$V6" | tr -d '\r' | grep -v '^$' || true)

# Every line has to be a network and nothing else. What is fetched here ends up
# in a file nginx reads as root and in firewall rules, and until 30.12.2026 it
# went into both as it came: an error page, or anything answering in
# Cloudflare's place, could have written a directive of its own.
if [ -z "$RANGES" ] || printf '%s\n' "$RANGES" | grep -Evq '^[0-9a-fA-F:.]+/[0-9]{1,3}$'; then
    logger -t techplay-cf-ranges "refused: the list is empty or holds a line that is not a network"
    rm -f "$TMP"; exit 1
fi

# Nor a network wider than Cloudflare publishes (/13 and /29 are its widest):
# one 0.0.0.0/0 in this list would open the origin to everybody.
WIDE=$(printf '%s\n' "$RANGES" | awk -F/ '{ if (index($1, ":") ? ($2 < 24) : ($2 < 12)) print }')
if [ -n "$WIDE" ]; then
    logger -t techplay-cf-ranges "refused: a network too wide to be Cloudflare's: $(printf '%s' "$WIDE" | head -1)"
    rm -f "$TMP"; exit 1
fi

{
  echo "# Real visitor IPs, restored from Cloudflare. Generated $(date -u '+%Y-%m-%d %H:%M UTC')"
  echo "# by /usr/local/bin/techplay-cf-ranges. Do not edit by hand."
  printf '%s\n' "$RANGES" | sed 's/^/set_real_ip_from /; s/$/;/'
  echo "real_ip_header CF-Connecting-IP;"
  echo "real_ip_recursive on;"
} > "$TMP"

# Refuse to install a list that came back short: a failed fetch would otherwise
# leave nginx trusting nothing and logging proxy addresses again.
if [ "$(grep -c set_real_ip_from "$TMP")" -lt 15 ]; then
    logger -t techplay-cf-ranges "refused: only $(grep -c set_real_ip_from "$TMP") ranges fetched"
    rm -f "$TMP"; exit 1
fi

# Without the date line, which alone reloaded nginx every week, and without
# empty lines, which older copies of this file had between the two lists.
if ! cmp -s <(grep -Ev '^(#|$)' "$TMP") <(grep -Ev '^(#|$)' "$OUT" 2>/dev/null); then
    OLD=$(mktemp)
    cp "$OUT" "$OLD" 2>/dev/null || : > "$OLD"
    cp "$TMP" "$OUT"

    if nginx -t >/dev/null 2>&1; then
        systemctl reload nginx
        logger -t techplay-cf-ranges "updated to $(grep -c set_real_ip_from "$OUT") ranges"
    else
        # The list that worked goes back. Left in place, a refused file changes
        # nothing today and stops nginx from coming up at its next restart,
        # whatever that restart was for.
        if [ -s "$OLD" ]; then cp "$OLD" "$OUT"; else rm -f "$OUT"; fi
        logger -t techplay-cf-ranges "refused by nginx -t: the previous list was put back"
    fi
    rm -f "$OLD"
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
HAVE=$(ufw status)
while read -r net; do
    [ -z "$net" ] && continue
    if ! printf '%s\n' "$HAVE" | grep -qF "$net"; then
        ufw allow proto tcp from "$net" to any port 80,443 comment 'Cloudflare' >/dev/null 2>&1
        logger -t techplay-cf-ranges "ufw: dodan novi Cloudflare opseg $net"
    fi
done <<< "$RANGES"
