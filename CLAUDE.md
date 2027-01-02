# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

TechPlay (techplay.gg) is a gaming media platform with three independently deployable components:

- **`backend/`** — Laravel 12 REST API (PHP 8.2+), served via Laravel Octane
- **`frontend/`** — Next.js 16 app (React 19, TypeScript), SSR + ISR
- **`discord/`** — TypeScript Discord bot named "Professor Buffy" (discord.js v14)

Production URLs (site is LIVE): `techplay.gg` (frontend), `api-beta.techplay.gg` (backend API + Filament admin — the "beta" in the hostname is historical, this IS production). There is no separate staging environment; every deploy goes straight to the live site.

---

## Commands

### Backend (run from `backend/`)

```bash
composer dev            # Start all: Laravel server, queue, pail logs, Vite
php artisan serve       # Backend only on :8000
php artisan queue:listen --tries=1
php artisan test                        # All tests
php artisan test --filter TestName      # Single test
php artisan test tests/Feature/GameTest.php
vendor/bin/pint                         # Code formatter (Laravel Pint)
php artisan migrate
php artisan migrate:fresh --seed
php artisan env:validate                # Check the config the app will actually run with
```

### Frontend (run from `frontend/`)

```bash
npm run dev             # Next.js dev server on :3000
npm run build           # Production build
npm run lint            # ESLint
npm run analyze         # Bundle analyzer (set ANALYZE=true)
```

### Discord Bot (run from `discord/`)

```bash
npm run dev             # ts-node src/index.ts (dev, with live reload)
npm run build           # tsc
npm start               # node dist/index.js (production)
npm test                # build + node:test over what gets announced and moderated
```

### Dev environment

LXC 107 `techplay-dev` on the owner's homelab, `192.168.0.32`, off unless started;
from outside, `techplay.adizeljkovic.com` behind its own password.
Code is edited here and copied there; never edit on the
box. Run checks there, not in `/tmp` on production.

```powershell
./deployment/dev/dev.ps1            # start, send the code, keep sending changes
./deployment/dev/dev.ps1 -Octane    # the same on Octane (default is PHP-FPM); use it before backend deploys
./deployment/dev/dev.ps1 -Test      # Pint, PHPUnit, tsc, ESLint
./deployment/dev/dev.ps1 -Stop      # switch it off
./deployment/dev/refresh-db.ps1     # fresh production copy with no personal data
```

A new table arrives empty until it is added to the allowlist in
`deployment/dev/export-clean-db.sh`; add it only if no row describes a person.

### Deployment

```powershell
./deployment/push_and_deploy.ps1   # Windows: git push, SSH deploy (from main only)
```

On the server, deploy through the script — ownership is split and doing it by
hand gets it wrong quietly:

```bash
techplay-deploy.sh              # git pull, both halves, health check
techplay-deploy.sh frontend     # one half
techplay-deploy.sh --no-pull    # when the pull already happened
```

`deploy.sh` is retired (29 Aug 2026) and now only prints where to go: it built
as whoever ran it, which over SSH is root, so it left a root-owned `.next` in a
`techplay` tree and reloaded root's empty pm2 daemon. The frontend half of
`techplay-deploy.sh` hands off to `deployment/deploy_frontend.sh`, which carries
the chunk archive (no ChunkLoadError for open tabs), the `fetch-cache` wipe
(without it admin edits never reach the site), the nginx `/games/` purge, the
Cloudflare purge, and an asset check that reads the pages back. Those five were
missing from the split-ownership script for a day.

**Ownership, since 28 Aug 2026:** `backend/` is `www-data` (octane, reverb,
queue worker), `frontend/` and `discord/` are `techplay` (next-server and the
bot under pm2), the repo root is `root`. A `git pull` as root leaves root-owned
files in a techplay tree and the next build fails on permissions — silently,
until the following restart. The script restores ownership before it builds,
which is the only reason it exists. No process runs as root. In a deploy, root
does the pull, `composer install`, the admin theme build and the system files
(cron scripts, supervisor, logrotate, PHP settings); every `artisan` command
runs as `www-data` (since 30 Dec 2026).

---

## Architecture

### Backend — Laravel 12

**API structure:** All endpoints are versioned under `/api/v1/` in `backend/routes/api.php`. Controllers live in `app/Http/Controllers/Api/V1/`. The `ApiResponse` trait (`app/Traits/ApiResponse.php`) standardizes `{ success, data, message }` JSON responses — use it in all controllers.

**Auth:** Laravel Sanctum with Bearer tokens. Token stored in frontend `localStorage`. Google and Discord OAuth via `GoogleAuthController` / `SocialAuthController`. No server-side session auth for API routes.

**Content model:** The central article type is `Article` (news, reviews, tech/hardware, guides, videos all share this model via polymorphic category association). `Game` is a standalone model populated by the store aggregator (`Services/Releases/BlindCatalogueSync`, `SteamService`, `PlayStationService`), not from MobyGames — that source was retired in the 08/2026 catalogue rebuild. **332,455 rows** (305,581 with a description) since the IGDB import of 20 Aug 2026 — the figure has been wrong in three docs at once, so read it from the database rather than from prose.

**Observers + cache revalidation:** Every content model has an Observer in `app/Observers/`. On publish, update **and delete**, observers call `RevalidationService::revalidateArticle()`, which POSTs to the Next.js `/api/revalidate` endpoint. There used to be two services doing this — `CacheRevalidationService` and `RevalidationService` — which is how `deleted()` came to clear Redis without telling the frontend; they were merged 18 Aug 2026. **All observers are registered in `AppServiceProvider`, and nowhere else** — `ArticleObserver` was also registered in `Article::booted()`, Laravel appends a listener per registration rather than deduplicating, and for two months every publish ran the whole fan-out twice: two Discord announcements, two notification walks, two payouts to the author (fixed 29 Aug 2026, guarded by `tests/Feature/PublishHappensOnceTest.php`).

**Publishing is a model event.** Anything that changes an article's status must go through the model (`$article->update(...)`), never a query-builder `update()` — a bulk update fires no events, so nothing downstream happens. `articles:publish-scheduled` did exactly that until 29 Aug 2026, and scheduled articles reached readers only when a listing TTL happened to lapse.

**Games database:** Built by the store aggregator — `SyncReleases` / `MergeReleases` over `Services/Releases/`, with `SteamService` and `PlayStationService` as sources. MobyGames and RAWG were retired in the 08/2026 rebuild. IGDB was not a source but a one-off import (20–21 Aug 2026) that roughly doubled the catalogue; its staging tables — `igdb_raw`, 8.16M rows and 65% of the database — and all eleven `igdb:*` commands were removed on 29 Aug once the derived data was verified in `games`, `game_external_ids`, `game_links`, `game_relations` and `studios`. The raw pull is archived at `/var/backups/igdb-archive/igdb-staging-2026-08-29.dump` (490 MB) and the tooling is in that commit, if the two are ever wanted together again. Games are stored locally in PostgreSQL; the API **never proxies a live request to a store**. `Game.genres` and `Game.platforms` are `TEXT[]` columns (renamed from `genre_names` / `platform_names` in that rebuild, along with `background_image` → `cover_url`) and are queried with `@> ARRAY[?]::text[]`, which is what the `games_genres_gin` / `games_platforms_gin` indexes answer. The `pgArray()` helper in `GameController` deserialises them when PDO hands them back as strings.

**XP / gamification:** `XpService` awards XP for comments, games added, games completed and game reviews, with a 100 XP/day cap and 60s cooldown. (Article reads award nothing — the constant existed but nothing ever called it, and it was removed on 11 Aug 2026 along with the per-visit view logs.) XP gates rank promotions via `Rank` model. Discord bot mirrors this system through the `/api/v1/discord/xp` endpoint.

**Admin panel:** Filament v5 at `/admin`, 16 resources (GTA 6, Guild Wars 2, the help centre, our own traffic count, ranks, achievements, quests, categories, page SEO, redirects, queued jobs and the wording of the account emails have no screen; their rows are edited in code or with `gw2:confirm`). There is **no theme package** — `viteTheme('resources/css/filament/admin/theme.css')` compiles the site's own design tokens onto Filament. (This file claimed NeoBrutalism, then Brisk; neither is installed.) No plugins: the jobs monitor and the charts went on 2 Jan 2027.

**Key services:**
- `SanitizationService` — XSS protection for all user content
- `ImageOptimizer` (GD, writes `_thumb`/`_medium`/`_large`) and `ImageDimensionService` (measures a cover so a share card can declare its size). There is no `ImageService`. A third one, `ImageOptimizationService`, needs `intervention/image`, which is **not in composer.json** — so it reports itself unavailable and every caller no-ops, and the media library ships originals only. Install the package or delete the service; do not add a fourth.
- `IndexNowService` — pings Bing/Yandex on publish via the `SubmitIndexNow` job
- `PayPalService` + `PayPalWebhookController` — shop orders (signature-verified webhooks)
- `CacheService` / `RevalidationService` — response caching with on-demand Next.js revalidation. The store is **Redis** (`CACHE_STORE=redis`, verified at runtime 28 Aug 2026 — this line has claimed `file` and, before that, Redis; it is Redis). Listings carry a generation (`CacheService::listingKey()`): `forgetListings()` raises `listing-gen.{type}` and every older key stops being asked for. The register this replaced was capped at 500 keys, so the 501st variant pushed a real one out and that page showed a stale list for an hour (replaced 30 Dec 2026). **Article cache keys are built by `CacheService::articleShowKey()` and cleared by `forgetArticle()` / `forgetListings()` — never write one out by hand, in code or in a test.** They were spelled in three places once, the versions drifted, and edits stopped reaching readers for an hour while a test that hardcoded the stale key reported green (fixed 19 Aug 2026).

**Real-time:** Laravel Reverb (WebSocket server) + Pusher protocol. Frontend uses `laravel-echo` + `pusher-js`. Events in `app/Events/` broadcast articles, comments and chat.

**Queue jobs:** `FlushViewCounters`, `PollSteamPresence`, `PublishArticleFanout`, `SubmitIndexNow`, `SendGiveawayReminders`, `EnrichSteamBatch`, `Sync{Steam,Xbox,Gog,PlayStation,Epic}Library`. (`FetchOgData`, `MobyEnrichmentJob`, `SendChatReminder` and `PingIndexNow` were listed here and do not exist.)

**Three queues, two workers.** `default` carries the heavy work (enrichment, library syncs, the publish fan-out); `live` carries only broadcasts, and has its own process so a chat message does not wait behind a five-minute sync. Events get there through the `BroadcastsOnTheLiveQueue` trait — add it to any new `ShouldBroadcast` event. The same process reads `urgent`: the two e-mails somebody waits for with the page open, confirming an address and resetting a password. Worker config lives in `deployment/supervisor-worker.conf` and the deploy script syncs it to `/etc/supervisor/conf.d/`.

**The scheduler runs as `www-data`** (its crontab), not root. Anything Laravel writes — compiled views, caches, `public/sitemap*.xml` — belongs to the `www-data` tree, and a root-run task leaves files the application cannot later overwrite. That is not hypothetical: on 29 Aug 2026 every sitemap was `root:root 644`, so `ArticleObserver` could not have rewritten `sitemap-news.xml` on publish.

**Testing:** PHPUnit, in-memory SQLite for tests (`DB_CONNECTION=sqlite`, `DB_DATABASE=:memory:`). Run `php artisan test`.

### Frontend — Next.js 16

**Routing:** App Router. Pages are under `frontend/app/`. Key sections: `/news`, `/reviews`, `/games`, `/guides`, `/hardware` (tech), `/gw2`, `/backlog-advisor`, `/giveaways`, `/shop`, `/profile`, `/settings`, `/welcome`. The forum, WoW Analyzer, leaderboard, bounty, seasons, The Last Disc, Frontiers and `/tools` were removed everywhere on 28 Dec 2026; do not bring them back.

**Data fetching strategy:** Server components fetch directly from backend at build/request time (`next: { revalidate: N }`). ISR is the primary caching strategy. Image optimization is **on**, with `unoptimized` set per image at the call site for everything that is not ours — game covers, Steam icons, Discord avatars, all already served by someone else's CDN. It read as globally disabled here for months; the switch was inverted because the global setting also stripped `srcset` and `sizes` from our own uploads, so a 412px phone was downloading a 1170px hero JPEG, and Next 16 offers no way back in (a custom loader and `unoptimized: true` both remove the `/_next/image` endpoint that a per-image `unoptimized={false}` would need). See the comment on `images` in `next.config.ts`.

**Auth:** Client-side only. `components/Session.tsx` stores the token in `localStorage`, restores it on mount and verifies in the background. **There is no `middleware.ts`** — it was deleted along with maintenance mode, so the frontend has no per-request middleware at all. Nothing enforces auth at the edge and nothing can, since the token lives in `localStorage`; pages gate themselves.

**API client:** `lib/api.ts` exports `getApiUrl()` which replaces `localhost` with `127.0.0.1` to avoid IPv6 issues in Node.js SSR. All fetch calls use `process.env.NEXT_PUBLIC_API_URL`.

**Client state:** `useSession()` (member, library, reminders) and `lib/client.ts` (`send`, `useApi`, `say`, `why`). Two themes, dark by default: every colour is a role token in `app/theme.css` (never a literal `#fff` in new CSS), the switch is `lib/theme.ts` + `components/Theme.tsx`.

**SEO:** `GlobalSeo` component renders dynamic meta tags. All JSON-LD is written by the frontend; Organization + WebSite come from `layout.tsx`. `SeoMeta` / `PageSeo` models hold per-page SEO overrides; `page_seo` is edited through a migration, it has no admin screen.

**Environment variables:**
- `NEXT_PUBLIC_API_URL` — e.g., `https://api-beta.techplay.gg/api/v1`
- `NEXT_PUBLIC_STORAGE_URL` — e.g., `https://api-beta.techplay.gg/storage`
- `NEXT_PUBLIC_APP_URL` — frontend base URL
- `REVALIDATION_SECRET` — shared secret for on-demand ISR revalidation

### Discord Bot — Professor Buffy

Single-guild bot. Services are singletons started in the `ClientReady` event:

| Service | Purpose |
|---|---|
| `PollingService` | Checks the site for news/giveaway updates, posts what `Announced` (by slug) has not seen |
| `XpService` | Awards 15 XP/message (60s cooldown), announces rank-ups |
| `ServerStatsService` | Updates voice channel names with live server stats |
| `RecapService` | Weekly activity recaps |
| `SubscriptionService` | DMs members who asked for news or giveaways |
| `StatusService` | Bot status rotation |

Slash commands defined in `src/commands/definitions.ts`, dispatched via `src/handlers/commands.ts`. Event handlers (welcome, moderation, challenge reactions) in `src/handlers/events.ts`.

Bot authenticates to the backend using a shared API token (not Sanctum — uses `throttle:300,1` Discord-specific routes).

---

## Key Conventions

**PostgreSQL TEXT[] arrays:** Game genre/platform/tag data is stored as PostgreSQL array columns. When PHP receives values from DB via PDO, they may arrive as raw strings like `{Action,"Role-Playing (RPG)"}`. Always pass through the `pgArray()` helper before using `array_map` or similar PHP array functions.

**Content revalidation flow:** Publish, update or delete an Article → Observer fires → `RevalidationService::revalidateArticle()` → POST to `{FRONTEND_URL}/api/revalidate` with Bearer **`REVALIDATE_SECRET_TOKEN`** (not `REVALIDATION_SECRET`; both names were in circulation and the endpoint reads either) → Next purges by **tag**. Note `revalidatePath()` on a dynamic route is a no-op in Next 16 — the tag purge is what actually works.

**N+1 prevention:** `Model::preventLazyLoading(!app()->isProduction())` is enabled in `AppServiceProvider`. All new queries must eager-load relationships. Violations throw in dev/staging.

**Maintenance mode:** removed (18 Aug 2026). The middleware that polled `/api/v1/system/status` and the `/coming-soon` page were deleted some time earlier; the `maintenance_mode` setting outlived both, still toggleable from the admin and connected to nothing, so switching it on would have claimed the site was down while the site kept serving. To take the site down deliberately, use `php artisan down` or nginx — neither costs a database round trip per request. `/api/v1/system/status` still exists as a liveness ping for the Discord bot.


---

## Documentation

**`docs/README.md` is the documentation.** One document, written 7 Sep 2026 from
measured state — schema, counts, versions and route lists all read off the
running system rather than copied from prose. Read it before any substantial
change; its "Zamke" section is the part that saves time, because it records the
things that are not visible in the code and were each paid for with a bug.

It replaced 89 files. Most of those were one-off audits and plans tied
to a date — records of decisions rather than reference — which is exactly why
they read as stale: they were never meant to stay true. They are gone from the
working tree and kept in git:

```bash
git log --diff-filter=D --name-only -- docs/
git show <commit>:docs/76-puni-pregled-08-2026.md
```

`docs/incidenti/` stays. Incident write-ups do not go stale.

**Update `docs/README.md` in the same commit as the change it describes.** A
document that lies is worse than none, and that is the one lesson the 84 files
it replaced actually carry.

---

## Platform Areas

TechPlay.gg is NOT just a gaming news blog. Platform areas:
- News (SEO trafik)
- Reviews (kredibilitet + SEO)
- Tech/Hardware (affiliate monetizacija)
- Guides (community + SEO)
- Game Database (SEO at scale, tisuće stranica)
- Release Calendar (recurring visits)
- User Profiles + XP + Achievements (retention, gamification)
- Comments (engagement)
- Discord Bot (Professor Buffy — bridging web i Discord)
- Shop + Giveaways (monetizacija + lead gen)
- GW2 Progression Advisor (niche tool, diferencijacija)

---

## Rules

- Always inspect existing code before making assumptions
- Do not break existing public routes or SEO pages
- Do not remove features without explicit instruction
- Keep frontend, backend, admin panel, database and Discord bot aligned
- When changing frontend behavior, check related API and backend logic
- When changing backend/API behavior, check frontend usage
- When changing database structure, update the Baza section of `docs/README.md`
- When implementing new features, update `docs/README.md`
- If something is unclear, write UNKNOWN and ask for clarification
- Prefer small, safe changes over large risky rewrites
- Always use `SanitizationService` for user-generated content
- Always use `ApiResponse` trait in controllers

---

## Product Direction

- News brings traffic
- Reviews bring credibility
- Game Database brings SEO scale
- Release Calendar brings recurring visits
- Comments, chat and lists bring community
- Profiles bring retention
- XP and achievements bring engagement
- Discord bot connects website and community
- Hardware/Tech content brings sponsorship and monetization potential

Avoid: generic blog structure, duplicated logic, undocumented hidden behavior, frontend-only features without backend support, unsafe Discord token handling.
