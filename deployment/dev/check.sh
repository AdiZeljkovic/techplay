#!/bin/bash
# Pint, PHPUnit, tsc and ESLint on the dev box, side by side. These used to run
# in /tmp on the production server, for want of anywhere else.
set -uo pipefail
cd /srv/techplay
out="$(mktemp -d)"

(cd backend && vendor/bin/pint --test > "$out/pint" 2>&1; echo $? > "$out/pint.rc") &
# In three parts, because one process takes two minutes. They share nothing:
# phpunit.xml gives each its own in-memory SQLite. Redis is pointed at a closed
# port so none of them can lean on, or disturb, the cache the site is using.
# The token gives each its own Storage::fake folder; sharing one, a part that
# started a test emptied the pictures another was about to look for.
for g in 0 1 2; do
    (cd backend && TEST_TOKEN=part$g REDIS_PORT=1 php -d memory_limit=1G vendor/bin/phpunit --colors=never \
        $(find tests -name '*Test.php' | LC_ALL=C sort | awk -v g=$g 'NR % 3 == g') > "$out/phpunit-$g" 2>&1; echo $? > "$out/phpunit-$g.rc") &
done
(cd frontend && npx tsc --noEmit -p . > "$out/tsc" 2>&1; echo $? > "$out/tsc.rc"
 npx eslint . > "$out/eslint" 2>&1; echo $? > "$out/eslint.rc") &
wait

fail=0
for t in pint phpunit-0 phpunit-1 phpunit-2 tsc eslint; do
    if [ "$(cat "$out/$t.rc")" = 0 ]; then echo "ok    $t"; else
        echo "FAIL  $t"; fail=1
        # Which ones, before the tail of why.
        grep -E '^[0-9]+\) |^Tests:' "$out/$t" || true
        tail -n 25 "$out/$t"
    fi
done
rm -rf "$out"
exit $fail
