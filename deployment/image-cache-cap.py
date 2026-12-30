#!/usr/bin/env python3
"""Hard ceiling on Next's optimised-image cache.

A ceiling, not a diet — and the size of it matters more than having one.

The first version of this reasoned from a write rate: 6.5 GB in two days, so
bound it hard at 4 GB. That was wrong, and measuring the cache rather than its
growth showed why. There is exactly **one variant per image** — 79,502
directories, 79,504 files, 58.6 KB each. next.config's six device sizes and
five qualities are not multiplying anything, because Next only writes what is
actually requested, and what is requested is one size of one cover.

So the growth was never a rate. It was the crawl reaching a catalogue of
142,110 games for the first time, optimising each cover once and then being
done: about **7.9 GB** for the whole thing.

Against that, a 4 GB cap does not protect the disk — it evicts covers that will
be asked for again, and every eviction buys another optimisation. Image
optimisation is the CPU-heaviest thing this box does, and 110 of today's 502s
were on /_next/image. A cap set below the working set turns a one-off cost into
a permanent one.

12 GB holds the whole catalogue with room to spare, on 59 GB of free disk. The
cap stays because unbounded is still not a plan: a redesign, a new size, or a
second image per game would all grow this, and the ceiling is where that gets
noticed instead of filling the disk.

The first version of this called `du` after every delete, which is quadratic
and did not finish on 106,000 files. Sizes come from the directory walk now,
and the total is arithmetic.
"""
import os
import subprocess

DIR = "/var/www/techplay/frontend/.next/cache/images"
# 2 GB, and the number changed meaning on 18.08.2026.
#
# It used to be a broom. The cache held re-encoded copies of game covers and
# screenshots fetched from Steam and MobyGames, and this script existed to stop
# them filling the disk — first at 4 GB, sweeping hourly and evicting artwork
# that would be asked for again, then raised to 12 GB to stop that treadmill.
#
# None of that is the job any more. Those images are served straight from the
# CDNs that host them; nothing re-encodes them here. What is left is our own
# artwork and avatars: 720 KB after the clear-out, a few hundred megabytes at
# the honest ceiling.
#
# So the cap is now an **alarm**, not a broom. Two gigabytes sits far above any
# real working set, which makes a prune no longer routine — it is the sound of
# something having gone wrong: a remote host added back to `remotePatterns`, or
# an `<Image>` that forgot `unoptimized`. That is exactly the mistake that grew
# this cache to 17 GB while a once-a-day check against 12 GB never fired, because
# it was under the line each morning and 5 GB over it by evening.
#
# If this ever logs a line, read it as a fault report rather than housekeeping.
CAP = int(os.environ.get("CAP_MB", "2048")) * 1024 * 1024

# The cache of fetched data, beside it (30.12.2026).
#
# Next keeps every answer it fetched from our API in .next/cache/fetch-cache,
# one file per address asked, and never removes one. The addresses are chosen
# by whoever is browsing (every search, every filter, every page of a list), so
# it only grows: 145,245 files and 918 MB six weeks after a deploy. A deploy
# empties it; between deploys nothing did.
#
# The same idea as above: a ceiling well over the working set, oldest first, and
# a line in syslog on the day it is needed. A file that is gone is a question
# asked again, nothing more.
DATA_DIR = "/var/www/techplay/frontend/.next/cache/fetch-cache"
DATA_CAP = int(os.environ.get("DATA_CAP_MB", "3072")) * 1024 * 1024


def cap(directory, ceiling, tag):
    if not os.path.isdir(directory):
        return

    files = []
    total = 0
    for root, _dirs, names in os.walk(directory):
        for name in names:
            # Which tags were cleared, where a version of Next keeps that on
            # disk: losing it would bring cleared answers back as fresh.
            if name.startswith("tags-manifest"):
                continue
            path = os.path.join(root, name)
            try:
                st = os.stat(path)
            except OSError:
                continue
            files.append((st.st_mtime, st.st_size, path))
            total += st.st_size

    if total <= ceiling:
        return

    files.sort()  # oldest first
    freed = 0
    removed = 0
    for _mtime, size, path in files:
        if total - freed <= ceiling:
            break
        try:
            os.unlink(path)
        except OSError:
            continue
        freed += size
        removed += 1

    for root, dirs, _names in os.walk(directory, topdown=False):
        for d in dirs:
            try:
                os.rmdir(os.path.join(root, d))
            except OSError:
                pass

    subprocess.run(
        ["logger", "-t", tag,
         f"pruned {removed} files, {freed // 1048576}MB; "
         f"{(total - freed) // 1048576}MB left (cap {ceiling // 1048576}MB)"],
        check=False,
    )


cap(DIR, CAP, "techplay-image-cache")
cap(DATA_DIR, DATA_CAP, "techplay-data-cache")
