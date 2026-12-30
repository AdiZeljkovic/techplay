<?php

namespace App\Http\Controllers\Api\V1;

use App\Casts\PostgresArray;
use App\Http\Controllers\Controller;
use App\Http\Controllers\SitemapController;
use App\Models\Article;
use App\Models\Game;
use App\Models\GameList;
use App\Models\GameRelation;
use App\Models\GameSeries;
use App\Services\CacheService;
use App\Services\SanitizationService;
use App\Support\TechplayScore;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;

class GameController extends Controller
{
    use ApiResponse;

    /** Parse PostgreSQL TEXT[] string like `{Action,"Role-Playing (RPG)"}` into a PHP array. */
    private function pgArray(mixed $value): array
    {
        return PostgresArray::parse($value);
    }

    /**
     * Related games, grouped under the words a page would use.
     *
     * `slug` is null for most of them and that is the normal case, not a gap:
     * DLC, mods and packs are not imported as pages, so the other side is a
     * name the page prints rather than a link it offers. The ones we do carry
     * come with everything needed to draw a card.
     *
     * @param  Collection<int, GameRelation>  $rows
     * @return array<string, array<int, array<string, mixed>>>
     */
    private function relations($rows): array
    {
        $out = [];

        foreach ($rows as $row) {
            $label = GameRelation::label($row->relation);
            $other = $row->other;

            $out[$label][] = [
                'name' => $other?->name ?? $row->other_name,
                'slug' => $other?->slug,
                'cover_url' => $other?->cover_url,
                'released' => $other?->released?->format('Y-m-d'),
            ];
        }

        /* A game can hold a hundred DLC rows; the page shows a shelf, not a
           catalogue. The ones with a page of their own lead, since those are
           the ones a reader can do something with. */
        return array_map(function ($games) {
            usort($games, fn ($a, $b) => ($b['slug'] !== null) <=> ($a['slug'] !== null));

            return array_slice($games, 0, 24);
        }, $out);
    }

    /**
     * The covers for a list of games we hold only the name and slug of.
     *
     * `similar_games` is written at import time from IGDB's own list, and a
     * cover stored then would be a copy that goes stale. One query on the way
     * out, behind the ten-minute page cache, keeps it current — and without it
     * the shelf draws a row of empty black cards, which is worse than the row
     * of text chips it replaced.
     *
     * @param  array<int, array{name: string, slug: string}>  $games
     * @return array<int, array<string, mixed>>
     */
    private function withCovers(array $games): array
    {
        if ($games === []) {
            return [];
        }

        $covers = Game::whereIn('slug', array_column($games, 'slug'))->pluck('cover_url', 'slug');

        return array_map(fn ($game) => $game + ['cover_url' => $covers[$game['slug']] ?? null], $games);
    }

    /**
     * A keyed map that stays a map when it is empty.
     *
     * PHP's empty array encodes as `[]`, so a field that is an object on every
     * game with relations became an array on every game without — the shape of
     * the field depending on whether there was anything to put in it. Clients
     * should not have to handle both.
     */
    private function keyed(array $map): object
    {
        return (object) $map;
    }

    /**
     * IGDB's seconds as hours, rounded the way a person would say them.
     *
     * `count` comes along because "24 hours, from 3 people" and "24 hours, from
     * 4,000" are not the same claim, and the page can say so.
     *
     * @return array{hastily?: int, normally?: int, completely?: int, count: int}|null
     */
    private function hours(mixed $seconds): ?array
    {
        if (! is_array($seconds) || $seconds === []) {
            return null;
        }

        $out = [];

        foreach (['hastily', 'normally', 'completely'] as $pace) {
            if (! empty($seconds[$pace])) {
                $out[$pace] = max(1, (int) round(((int) $seconds[$pace]) / 3600));
            }
        }

        return $out === [] ? null : $out + ['count' => (int) ($seconds['count'] ?? 0)];
    }

    /** How many votes at the catalogue's average every rating is weighed against. */
    private const TRUST = 25;

    private const AVERAGE = 6.9;

    /** Every ordering the list answers. Anything else is the default, under the default's cache key. */
    private const ORDERINGS = ['rating', '-rating', '-released', 'released', 'name', '-name', '-views', '-added', '-popularity'];

    /**
     * How deep the list goes by page number.
     *
     * A page is an OFFSET, and Postgres walks every row before it: page 2,000
     * of the popularity list took 1.05 s on the test box (30 Dec 2026). Nobody
     * browses there — a genre, a platform or a search reaches those games in
     * one step — but a crawler following "load more" will, a page at a time,
     * for as long as there is a next link.
     */
    private const DEEPEST_PAGE = 500;

    /**
     * The weighed rating with its numbers written in: TRUST × AVERAGE = 172.5.
     *
     * Bound as parameters, as it was, this ORDER BY could not use an index —
     * an index matches an expression by what it says, and `?` says nothing.
     * "Top rated" read all 332,000 rows and sorted them, 310 ms a time.
     * `games_hub_weighed` is built on exactly this string, and a test keeps
     * it, the migration and the two constants above in step.
     */
    public const WEIGHED = '((ratings_count * NULLIF(rating, 0) + 172.5) / (ratings_count + 25))';

    /**
     * A page of this list, by address — carrying only what the list reads.
     *
     * The links used to be the whole request with the page number changed,
     * and they are cached with the list: whatever else the first visitor had
     * in their address was handed to everybody after them for five minutes.
     */
    private function pageUrl(Request $request, int $page): string
    {
        $kept = array_filter(
            $request->only(['search', 'genres', 'platforms', 'tags', 'ordering', 'year_from', 'year_to', 'min_rating', 'status', 'series', 'page_size']),
            fn ($value) => is_scalar($value) && $value !== '',
        );

        return $request->url().'?'.http_build_query($kept + ['page' => $page]);
    }

    public function index(Request $request)
    {
        // Cut to size before any of it reaches a query or a cache key: an
        // array where a word was expected was a 500, and a made-up ordering
        // was one more cached copy of the default list.
        $word = fn (string $key, int $most): string => is_scalar($value = $request->input($key, ''))
            ? mb_substr(trim((string) $value), 0, $most)
            : '';

        $search = $word('search', 100);
        $genre = $word('genres', 60);       // text name e.g. "Action"
        $platform = $word('platforms', 60);    // text name e.g. "PC"
        $tag = $word('tags', 60);           // text name e.g. "Open World"
        $ordering = in_array($request->input('ordering'), self::ORDERINGS, true) ? $request->input('ordering') : '-rating';
        $yearFrom = (int) $request->input('year_from', 0);
        $yearTo = (int) $request->input('year_to', 0);
        $minRating = (float) $request->input('min_rating', 0);
        // released | upcoming | undated — the hub's rail offers these with
        // counts, so the list has to be able to answer them.
        $status = in_array($request->input('status'), ['released', 'upcoming', 'undated'], true) ? $request->input('status') : 'all';
        $page = max(1, min(self::DEEPEST_PAGE, (int) $request->input('page', 1)));
        $pageSize = min(40, max(10, (int) $request->input('page_size', 20)));

        /*
         * The series filter takes the slug, not the key.
         *
         * `series_key` is a bare integer with no meaning to a reader, and the
         * page that uses this filter is /games/series/{slug} — so the slug is
         * what travels. An unknown slug resolves to null and the filter is not
         * applied; the route above it answers 404 before that can happen, and a
         * stray ?series=nonsense on /games should not empty the catalogue.
         */
        $seriesSlug = $word('series', 120);
        $seriesKey = $seriesSlug !== ''
            ? GameSeries::where('slug', $seriesSlug)->value('series_key')
            : null;

        $cacheKey = 'games.index.v5.'.md5(json_encode([
            $search, $genre, $platform, $tag, $ordering, $yearFrom, $yearTo, $minRating, $status, $page, $pageSize, $seriesKey,
        ]));

        $payload = Cache::remember($cacheKey, 300, function () use ($search, $genre, $platform, $tag, $ordering, $yearFrom, $yearTo, $minRating, $status, $page, $pageSize, $seriesKey, $request) {
            $today = now()->toDateString();
            $q = Game::query()
                ->when($search, fn ($q) => $q->where('name', 'ilike', SanitizationService::like($search)))
                ->when($genre, fn ($q) => $q->whereRaw('genres @> ARRAY[?]::text[]', [$genre]))
                ->when($platform, fn ($q) => $q->whereRaw('platforms @> ARRAY[?]::text[]', [$platform]))
                ->when($tag, fn ($q) => $q->whereRaw('tags @> ARRAY[?]::text[]', [$tag]))
                ->when($seriesKey !== null, fn ($q) => $q->where('series_key', $seriesKey))
                ->when($yearFrom > 0, fn ($q) => $q->where('released', '>=', "{$yearFrom}-01-01"))
                ->when($yearTo > 0, fn ($q) => $q->where('released', '<=', "{$yearTo}-12-31"))
                ->when($minRating > 0, fn ($q) => $q->where('rating', '>=', $minRating))
                ->when($status === 'released', fn ($q) => $q->where('released', '<=', $today))
                ->when($status === 'upcoming', fn ($q) => $q->where('released', '>', $today))
                ->when($status === 'undated', fn ($q) => $q->whereNull('released'))
                ->select(['id', 'slug', 'name', 'released', 'rating', 'cover_url', 'platforms', 'genres']);

            // The game itself before its editions: a search for "Half-Life 2"
            // should lead with the game, not sixteen compilations of it.
            // Within an explicit Compilation/Add-on filter every row carries
            // the same penalty, so this changes nothing there. (Postgres
            // array-overlap; the sqlite test database skips the demote.)
            if (DB::getDriverName() === 'pgsql') {
                $q->orderByRaw("(genres && ARRAY['Add-on','Compilation','Special edition']::text[])::int asc");
            }

            // Ordering. DESC on Postgres puts NULLs first, which led every
            // "Top Rated" list with unrated games — hence the explicit
            // NULLS LAST (modern SQLite accepts the same spelling).
            match ($ordering) {
                'rating' => $q->orderBy('rating'),
                '-released' => $q->orderByRaw('released DESC NULLS LAST'),
                'released' => $q->orderBy('released'),
                'name' => $q->orderBy('name'),
                '-name' => $q->orderByDesc('name'),
                '-views' => $q->orderByDesc('views'),  // trending by real page views
                '-added' => $q->orderByDesc('id'),     // recently added to the database
                // What people are actually playing and looking up, from IGDB's
                // popularity primitives — 125,237 games carry one. NULLS LAST
                // for the rest, same as rating above and for the same reason.
                //
                // Broken by our own page views, because a percentile of 100
                // means "top half a percent of its measure" and around two
                // hundred games sit there. Without a second key their order is
                // whatever the planner felt like, and it would change between
                // requests on the most visible page of the section.
                '-popularity' => $q->orderByRaw('popularity DESC NULLS LAST')->orderByDesc('views')->orderBy('id'),
                // -rating (default). Weighed by how many people voted: the
                // plain average led "Open world" with an add-on five people
                // gave 9.99. Every game starts as if TRUST people had given it
                // the catalogue's own average, and real votes pull it away.
                // The unrated follow, the ones people look up first.
                default => $q->orderByRaw(self::WEIGHED.' DESC NULLS LAST')
                    ->orderByRaw('popularity DESC NULLS LAST')->orderBy('id'),
            };

            $games = $q->paginate($pageSize, ['*'], 'page', $page);

            return [
                'count' => $games->total(),
                'next' => $games->hasMorePages() && $page < self::DEEPEST_PAGE ? $this->pageUrl($request, $page + 1) : null,
                'previous' => $page > 1 ? $this->pageUrl($request, $page - 1) : null,
                'results' => $games->items(),
                /*
                 * `pagination`, beside the count-and-next convention this one
                 * grew up with. Note what the old keys cannot say: `next` is a
                 * URL, so a client asking "which page am I on, and how many
                 * are there" has to parse it out of a query string. This block
                 * answers that directly, and it is the same block every other
                 * listing endpoint now sends.
                 *
                 * `results` is deliberately not duplicated as `data` — that
                 * would write a page of games into the response twice, and
                 * this one is cached. The item key is normalised when the
                 * eighteen front-end files that read `results` are, which is
                 * its own commit.
                 */
                'pagination' => $this->paginationMeta($games),
            ];
        });

        return response()->json($payload)
            ->header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    }

    public function show(Request $request, string $slug)
    {
        $payload = Cache::remember(CacheService::gameShowKey($slug), 600, fn () => $this->buildShowPayload($slug));

        if (! $payload) {
            // Deleted on purpose (adult purge) answers 410, so crawlers drop
            // the page quickly instead of retrying a 404 for months.
            $gone = DB::table('game_tombstones')->where('slug', $slug)->exists();

            return response()->json(
                ['message' => $gone ? 'Game removed' : 'Game not found'],
                $gone ? 410 : 404
            );
        }

        $this->trackView((int) $payload['id'], $request->ip());

        return response()->json($payload)
            ->header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    }

    /**
     * Public, non-empty lists that hold this game — a few of them, and a total.
     *
     * Ordered by likes: on a game with a hundred lists behind it the three
     * worth showing are the ones people agreed with, not the newest three.
     */
    private function listsContaining(Game $game): array
    {
        $base = GameList::query()
            ->where('is_public', true)
            ->where('is_draft', false)
            ->whereHas('items', fn ($q) => $q->where('game_id', $game->id));

        $total = (clone $base)->count();

        if ($total === 0) {
            return ['total' => 0, 'items' => []];
        }

        $lists = $base
            ->withCount(['likes', 'items'])
            ->with('user:id,username,display_name')
            ->orderByDesc('likes_count')
            ->orderByDesc('updated_at')
            ->limit(3)
            ->get();

        return [
            'total' => $total,
            'items' => $lists->map(fn (GameList $l) => [
                'name' => $l->name,
                'slug' => $l->slug,
                'list_type' => $l->list_type,
                'items_count' => $l->items_count,
                'likes_count' => $l->likes_count,
                'username' => $l->user?->username,
                'display_name' => $l->user?->display_name,
            ])->all(),
        ];
    }

    /**
     * Buffer game page views in Redis (flushed to views by
     * FlushViewCounters), throttled to one count per IP per 30 minutes.
     */
    private function trackView(int $gameId, ?string $ip): void
    {
        try {
            $throttleKey = "game_view_{$gameId}_".md5((string) $ip);
            if (! Cache::has($throttleKey)) {
                Cache::put($throttleKey, 1, 1800);
                Redis::incr("views:game:{$gameId}");
            }
        } catch (\Throwable) {
            // View tracking must never break the page
        }
    }

    /**
     * The canonical detail payload. Real columns first; the import payload is
     * consulted only for what has not been promoted yet (vote counts, the
     * attribute list). No RAWG cosplay fields — a client that wants a value we
     * do not have should see it missing, not null-with-a-familiar-name.
     */
    private function buildShowPayload(string $slug): ?array
    {
        $game = Game::where('slug', $slug)
            ->with([
                'studios:id,name,slug,logo_url,games_count',
                'links:id,game_id,kind,service,url',
                'relations.other:id,name,slug,cover_url,released',
            ])
            // Two subqueries here save the page two client requests per render.
            ->withCount('readerRatings')
            ->first();

        if (! $game) {
            return null;
        }

        $esrb = collect($game->age_ratings ?? [])
            ->first(fn ($r) => ($r['rating_system_name'] ?? '') === 'ESRB Rating');

        return [
            'id' => $game->id,
            'name' => $game->name,
            'slug' => $game->slug,
            // Third-party HTML — the catalogue's, not ours — going straight
            // into dangerouslySetInnerHTML on every game page. Purified on the
            // way out rather than at ingest so the 140k rows already in the
            // table are covered too, not just the next import.
            'description' => $game->description
                ? app(SanitizationService::class)->sanitizeCatalogueText($game->description)
                : null,
            // Whether the page may ask Google to index it (config/seo.php).
            'for_google' => $game->isForGoogle(),
            'released' => $game->released?->format('Y-m-d'),
            'release_precision' => $game->release_precision,
            'cover_url' => $game->cover_url,
            'website' => $game->website,
            'rating' => $game->rating,
            'rating_top' => 10,
            // The importer's vote count, not ours. See reader_ratings_count.
            'ratings_count' => (int) $game->ratings_count,

            /*
             * How many members have rated this game here.
             *
             * Distinct from `ratings_count` above, which arrived with the
             * catalogue and is non-zero for most of it. The page was guarding
             * the ratings request on that one, so it asked on nearly every
             * game and got an empty aggregate back — 985 such calls in a single
             * day, from real browsers, against a table with no rows in it.
             */
            'reader_ratings_count' => (int) ($game->reader_ratings_count ?? 0),
            /*
             * So the page can decide not to ask.
             *
             * The game page fires two client calls on every render — one for
             * forum threads, one for ratings — and in nine days Googlebot made
             * 37,275 of them while rendering. 99% came back empty, because
             * almost no game in a catalogue of 332,455 has either. That was 55%
             * of everything Google spent on this site.
             *
             * A count in the payload the page already fetches costs one
             * subquery and lets the client skip a request that has nothing to
             * return.
             */
            'esrb_rating' => $esrb ? ['name' => $esrb['rating_name']] : null,
            'age_ratings' => $game->age_ratings ?? [],
            'attributes' => $game->attributes ?? [],
            'alt_titles' => $game->alt_titles ?? [],
            'platforms' => $game->platforms ?? [],
            'genres' => $game->genres ?? [],
            'tags' => $game->tags ?? [],
            'developers' => $game->developers ?? [],
            'publishers' => $game->publishers ?? [],

            /* The same credits as somewhere to go. The two arrays above stay:
               they cover games we never matched to IGDB, and they are what the
               page prints when a studio has no row of its own. */
            'studios' => $game->studios->map(fn ($studio) => [
                'name' => $studio->name,
                'slug' => $studio->slug,
                'logo_url' => $studio->logo_url,
                'games_count' => $studio->games_count,
                'role' => $studio->pivot->role,
            ])->values()->all(),
            'series_key' => $game->series_key,
            'series_name' => $game->series_name,
            /* The series as somewhere to go. The name was printed as plain
               text and the rail below it stopped at six games, so a reader on
               entry four of a fourteen-game series had no way to see the rest.
               Null when the series has no row yet — a fresh import before
               games:sync-series runs — and the page prints the name flat, as
               it did before. */
            'series_slug' => $game->series_key
                ? GameSeries::where('series_key', $game->series_key)->value('slug')
                : null,
            'videos' => $game->videos ?? [],
            'box_art' => $game->box_art ?? [],
            'critic_scores' => $game->critic_scores,
            'techplay_score' => $this->techplayScore($game),
            'screenshots_count' => count(array_is_list($game->screenshots ?? [])
                ? ($game->screenshots ?? [])
                : (($game->screenshots ?? [])['screenshots'] ?? ($game->screenshots ?? [])['results'] ?? [])),
            'views' => (int) $game->views,

            /* Member lists this game appears in.
               A game page is the busiest surface on the site — 332,455 of them —
               and until now none of them mentioned that somebody had put this
               game in a ranking. The lists were unreachable from anywhere; this
               is the widest door there is to them. */
            'in_lists' => $this->listsContaining($game),

            /* Where this game stands, and by which measure — a percentile with
               no name beside it is a number nobody can check. Null for the 62%
               of the catalogue IGDB has no reading for, and the page says
               nothing rather than guessing.
               The column holds basis points so the ordering has something to
               work with; 9,984 is not a thing to print beside a game, so what
               goes out is the percentile it means. */
            'popularity' => $game->popularity === null ? null : [
                'percentile' => (int) round(((int) $game->popularity) / 100),
                'metric' => $game->popularity_metric,
            ],

            /* What the rewritten page draws. Hours rather than the seconds the
               column holds — the precision is worth keeping in the database and
               worth losing on the page, where "about 24 hours" is the answer
               and "86,400 seconds" is a puzzle. */
            'time_to_beat' => $this->hours($game->time_to_beat),
            'game_modes' => $this->pgArray($game->game_modes),
            'player_perspectives' => $this->pgArray($game->player_perspectives),
            'multiplayer' => $game->multiplayer ?: null,
            'languages' => $game->languages ?? [],
            'artworks' => $game->artworks ?? [],
            'similar_games' => $this->withCovers($game->similar_games ?? []),
            'engines' => $this->pgArray($game->engines),

            /* Grouped by what the link is for, because "where to buy it" and
               "where its people are" are two different rows on the page. */
            'links' => $this->keyed($game->links
                ->groupBy('kind')
                ->map(fn ($group) => $group->map(fn ($link) => [
                    'service' => $link->service,
                    'url' => $link->url,
                ])->values()->all())
                ->all()),

            /* Both directions in one list, grouped under the words a page uses:
               a DLC page names its game, and the game's page names its DLC. */
            'related' => $this->keyed($this->relations($game->relations)),
        ];
    }

    /**
     * The TechPlay score, same blend the ratings endpoint serves: our own
     * editorial review (60%) against the members' scores (40%), each alone
     * when the other is missing. Computed, never stored — a stored copy
     * would only ever be stale.
     */
    private function techplayScore(Game $game): ?float
    {
        $editorial = Article::where('game_id', $game->id)
            ->where('status', 'published')
            ->whereNotNull('review_score')
            ->orderByDesc('published_at')
            ->value('review_score');
        $editorial = $editorial !== null ? (float) $editorial : null;

        /*
         * Finished ratings only.
         *
         * This averaged every row, drafts included, while the ratings widget on
         * the same page counted `is_draft = false` — so one unfinished rating
         * made the header and the widget disagree about the same score. The
         * widget was right: a draft is a rating somebody has not sent yet.
         */
        $stars = DB::table('game_ratings')
            ->where('game_slug', $game->slug)
            ->where('is_draft', false)
            ->selectRaw('count(*) as count, avg(rating) as average')
            ->first();

        $community = TechplayScore::community(
            $stars?->average !== null ? (float) $stars->average : null,
            (int) ($stars?->count ?? 0),
        );

        return TechplayScore::blend($editorial, $community);
    }

    /**
     * GET /games/{slug}/bundle — everything one game page needs, in one call.
     *
     * The page was making five requests per render: the game, its screenshots,
     * its series and its related articles, plus a list that is gone since. The API meters at
     * sixty requests a minute keyed on the caller's IP, and every server render
     * leaves from one address — so twelve game views a minute exhausted the
     * budget and the thirteenth got a 429 that the render turned into a 500.
     * Measured against production: five of twelve pages failed at a pace of
     * fifteen requests a minute, sixty-three of seventy-five at full speed.
     *
     * A crawler does not browse at twelve pages a minute, and there are 114,000
     * of these. This is the difference between a catalogue that can be indexed
     * and one that cannot.
     *
     * The separate endpoints stay: they are used elsewhere. The bundle exists
     * to be cached and shared, so it answers the same way for everybody.
     */
    public function bundle(Request $request, string $slug)
    {
        $game = $this->show($request, $slug);

        // Not found or gone: hand the caller the same status rather than an
        // envelope wrapped around an error.
        if ($game->getStatusCode() !== 200) {
            return $game;
        }

        $decode = function ($response, string $key, $fallback) {
            $data = json_decode($response->getContent(), true);

            return $data[$key] ?? $fallback;
        };

        return response()->json([
            'game' => json_decode($game->getContent(), true),
            'screenshots' => $decode($this->screenshots($slug), 'results', []),
            'series' => $decode($this->series($slug), 'results', []),
            'articles' => $decode($this->articles($slug), 'data', []),
        ])->header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    }

    public function articles(string $slug)
    {
        $gameId = Game::where('slug', $slug)->value('id');

        if (! $gameId) {
            return response()->json(['data' => []]);
        }

        $articles = Cache::remember("games.articles.v2.{$gameId}", 600, function () use ($gameId) {
            $articles = Article::where('game_id', $gameId)
                ->where('status', 'published')
                ->with('category:id,name,type')
                ->orderByDesc('published_at')
                ->limit(6)
                ->get(['id', 'slug', 'title', 'excerpt', 'featured_image_url', 'published_at', 'review_score', 'category_id'])
                ->map(fn ($a) => [
                    'slug' => $a->slug,
                    'title' => $a->title,
                    'excerpt' => $a->excerpt,
                    'image' => $a->featured_image_url,
                    'published_at' => $a->published_at?->toIso8601String(),
                    'review_score' => $a->review_score,
                    'category' => $a->category->name ?? null,
                    'path' => SitemapController::getArticleTypePath($a->category->type ?? 'news'),
                ]);

            // Guides ride the same spine: everything written about the game,
            // one list, told apart by the path it links to.
            $guides = DB::table('guides')
                ->where('game_id', $gameId)
                ->where('status', 'published')
                ->orderByDesc('published_at')
                ->limit(4)
                ->get(['slug', 'title', 'excerpt', 'featured_image_url', 'published_at'])
                ->map(fn ($g) => [
                    'slug' => $g->slug,
                    'title' => $g->title,
                    'excerpt' => $g->excerpt,
                    'image' => $g->featured_image_url,
                    'published_at' => $g->published_at,
                    'review_score' => null,
                    'category' => 'Guide',
                    'path' => 'guides',
                ]);

            return $articles->concat($guides)->sortByDesc('published_at')->values();
        });

        return response()->json(['data' => $articles])
            ->header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    }

    public function screenshots(string $slug)
    {
        $data = Game::where('slug', $slug)->value('screenshots');
        $data = is_string($data) ? json_decode($data, true) : $data;

        // Moby wrapped its list; the aggregator writes a plain array of URLs.
        $results = array_is_list($data ?? [])
            ? ($data ?? [])
            : ($data['screenshots'] ?? $data['results'] ?? []);

        return response()->json(['count' => count($results), 'results' => $results]);
    }

    public function videos(string $slug)
    {
        $data = Game::where('slug', $slug)->value('videos');
        $data = is_string($data) ? json_decode($data, true) : $data;
        $results = is_array($data) ? array_values($data) : [];

        return response()->json(['count' => count($results), 'results' => $results]);
    }

    /**
     * Games in the same series. The old endpoint replayed a Moby payload blob;
     * this one asks our own catalogue, which is the point of having one.
     */
    public function series(string $slug)
    {
        $game = Game::where('slug', $slug)->first(['id', 'series_key']);

        if (! $game || ! $game->series_key) {
            return response()->json(['count' => 0, 'results' => []]);
        }

        $results = Game::where('series_key', $game->series_key)
            ->where('id', '!=', $game->id)
            ->orderByDesc('rating')
            ->limit(10)
            ->get(['slug', 'name', 'released', 'rating', 'cover_url'])
            ->map(fn ($g) => [
                'slug' => $g->slug,
                'name' => $g->name,
                'released' => $g->released?->toDateString(),
                'rating' => (float) $g->rating,
                'cover_url' => $g->cover_url,
            ]);

        return response()->json(['count' => $results->count(), 'results' => $results]);
    }

    /**
     * The series itself, by slug.
     *
     * `series()` above answers "what else is in this game's series" for a game
     * page. This one answers "what is this series", which is what
     * /games/series/{slug} is, and carries the counts and the year span the
     * page states in prose and in its VideoGameSeries block.
     */
    public function seriesShow(string $slug)
    {
        $series = GameSeries::where('slug', $slug)->first();

        if (! $series) {
            return response()->json(['message' => 'Series not found'], 404);
        }

        // Cheap, and it keeps the page honest: platforms and genres are read
        // off the member games rather than stored on the series, where they
        // would go stale the moment a new entry lands.
        $facets = Cache::remember('series.facets.'.$series->series_key, 3600, function () use ($series) {
            $games = Game::where('series_key', $series->series_key)
                ->get(['platforms', 'genres']);

            $flatten = function (string $field) use ($games) {
                $all = [];
                foreach ($games as $game) {
                    foreach (($game->{$field} ?? []) as $value) {
                        $all[$value] = ($all[$value] ?? 0) + 1;
                    }
                }
                arsort($all);

                return array_slice(array_keys($all), 0, 8);
            };

            return ['platforms' => $flatten('platforms'), 'genres' => $flatten('genres')];
        });

        return response()->json([
            'slug' => $series->slug,
            'name' => $series->name,
            'games_count' => $series->games_count,
            'first_year' => $series->first_year,
            'last_year' => $series->last_year,
            'described_count' => $series->described_count,
            'platforms' => $facets['platforms'],
            'genres' => $facets['genres'],
        ]);
    }
}
