# TechPlay redesign prototype (Next.js)

A separate project. It does not touch `E:\Projekti\TechPlay` and only reads the public API with GET requests.

## Run it

Double-click `start.cmd` (or run `scripts\restart.ps1`, which builds and starts the server), then open:

- **Homepage: http://127.0.0.1:3210/premiere** (member view: `?as=member`)
- **Every page, grouped: http://127.0.0.1:3210/prototip**

The server listens on 127.0.0.1 only. It serves the built site, so a change in the source shows after the next build.

Node.js is portable, in `E:\Projekti\Redizajn\.tools`. Nothing is installed system-wide, and PATH and the registry are unchanged.

## Stack

Next.js 16.3.6, React 19.2.3, TypeScript, Node 22: the same versions as production.

## What is live and what is not

| Content | Source |
|---|---|
| Stories, reviews, guides, games, studios, releases, profiles, lists, help, company facts | Live public API (`api-beta.techplay.gg`), GET only, cached |
| Search | Live, through `/api/search` |
| Member data | Simulated with `?as=member`; nothing is saved |
| Shop products | Six samples, each marked Sample (production has no products yet) |
| GTA 6 and GW2 hubs | Snapshots in `app/gw2/*.json` and `lib/gta6.ts`, written by `scripts/gw2_*.py` |
| Forms (contact, checkout) | Do not send anything |

What the backend still has to provide is listed in `E:\Projekti\Redizajn\BACKEND-TODO.md`.

## Where things are

- `app/premiere` is the homepage and the parts every page shares (header, footer, cards).
- `app/_company` is the kit of the company pages (About, Contact, Advertise, legal texts, Help).
- `app/prototip/pages.json` is the index of pages shown at `/prototip`.
- `scripts/` holds what makes the site's own art and data: `trophies` (achievement tiles), `company` (desk renders),
  `blender/buffy` (rank owls), `icons.py`, `legal_extract.mjs`, `gw2_*.py`, `tour_shots.py` (index thumbnails).
- `scripts/sweep_pages.py <out dir> <width> [--resume]` opens every page of the index whole and reports status, script
  errors, broken pictures and sideways scroll. It is the check that fits this design; `verify_gta.py`, `verify_gw2.py`
  and `verify_tour.py` are older checks of the two hubs and the index.
- Everything that was removed is kept, by date, in `E:\Projekti\Redizajn\_obrisano`. The old design, its routes and its
  styles are in `_obrisano\2026-12-28\ciscenje`.

## Not production code yet

- Plain `<img>` is used. Production needs `next/image`, with `unoptimized` for all store art.
- Stylesheets are global CSS. Production must scope them, because they would otherwise override Tailwind.
