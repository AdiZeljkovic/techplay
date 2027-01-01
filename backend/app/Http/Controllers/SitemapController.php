<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Api\V1\Gw2PublicController;
use App\Models\Article;
use App\Models\Category;
use App\Models\Game;
use App\Models\GameList;
use App\Models\GameSeries;
use App\Models\Gta6Character;
use App\Models\Guide;
use App\Models\HelpArticle;
use App\Models\HelpCategory;
use App\Models\Product;
use App\Models\Studio;
use App\Models\User;
use App\Services\Gw2\Advisor\MasteryInsights;
use App\Services\Releases\CalendarVisibility;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class SitemapController extends Controller
{
    /** When there was last something new to read, not when the row last moved. */
    private const TEXT_DATE = 'coalesce(content_updated_at, published_at, created_at)';

    private string $frontendUrl;

    private string $apiUrl;

    /**
     * What robots.txt says until an editor writes something else.
     *
     * One group for everybody. A crawler obeys the most specific group that
     * names it and ignores the rest, and the file before this gave Googlebot
     * and Bingbot groups of their own holding nothing but `Allow` — so every
     * `Disallow` above them applied to nobody that mattered, and Googlebot spent
     * 258 fetches in a fortnight on the cookie-consent endpoint.
     *
     * /login and /register are not here: they answer `noindex`, and a page that
     * may not be fetched is a page whose noindex is never read.
     */
    public const ROBOTS = <<<'TXT'
        User-agent: *
        Allow: /
        Disallow: /api/
        Disallow: /admin
        Disallow: /proxy/
        Disallow: /consent
        Disallow: /*?_rsc=

        User-agent: Mediapartners-Google
        Allow: /

        User-agent: meta-externalagent
        User-agent: Amazonbot
        Disallow: /
        TXT;

    /** The filter pages that are written for (app/games/facets.ts); any other answers noindex. */
    private const GENRES = [
        'action', 'rpg', 'adventure', 'strategy', 'shooter', 'puzzle', 'horror', 'indie',
        'platformer', 'simulation', 'racing', 'sports', 'fighting', 'casual',
    ];

    public function __construct()
    {
        // Every URL in every sitemap is built from this, so it has to be one
        // address. config('app.frontend_url') doubles as the CORS allow-list
        // and can hold several comma-separated origins — which would have put
        // "https://a,https://b/games/foo" in 166,000 places. site_url is
        // normalised in config/app.php for exactly this.
        $this->frontendUrl = rtrim((string) config('app.site_url'), '/');
        $this->apiUrl = config('app.url', 'https://api-beta.techplay.gg');
    }

    /**
     * Main Sitemap Index - links to all sub-sitemaps
     * Only includes sitemaps that have content to avoid Google "Missing XML tag" errors
     */
    public function index(bool $everything = false): Response
    {
        $everything = $everything || config('seo.google_games') === 'all';
        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n";
        $xml .= '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";

        // Always-present sitemaps (static pages, categories always have entries)
        $sitemaps = [
            'sitemap-pages.xml',
            'sitemap-articles.xml',
            'sitemap-categories.xml',
            'sitemap-hub.xml',
        ];

        // Conditional sitemaps - only include if they have content
        if (Guide::where('status', 'published')->where('is_noindex', false)->exists()) {
            $sitemaps[] = 'sitemap-guides.xml';
        }
        if (Product::where('is_active', true)->exists()) {
            $sitemaps[] = 'sitemap-products.xml';
        }
        // Lists were absent from every sitemap since the day they shipped, so
        // the only pages on this site written by its members were the only ones
        // Google was never told about.
        if (self::hasPublishedLists()) {
            $sitemaps[] = 'sitemap-lists.xml';
        }
        // Its own file rather than a few thousand more lines in
        // sitemap-hub.xml: a page type this new is one whose indexing you want
        // to be able to read on its own in Search Console.
        if (self::hasGw2Catalogue()) {
            $sitemaps[] = 'sitemap-gw2.xml';
        }
        if (GameSeries::indexable()->exists()) {
            $sitemaps[] = 'sitemap-series.xml';
        }
        if (Game::sought()->originals()->exists()) {
            $sitemaps[] = 'sitemap-games-sought.xml';
        }
        if (Article::where('status', 'published')->whereBetween('published_at', [now()->subHours(48), now()])->exists()) {
            $sitemaps[] = 'sitemap-news.xml';
        }
        if (Article::where('status', 'published')->whereNotNull('featured_image_url')->exists()) {
            $sitemaps[] = 'sitemap-images.xml';
        }

        /*
         * When each file last had something new in it, or nothing at all.
         *
         * Four of these said "seven days ago" at every hour of every day. A date
         * that moves by itself teaches a crawler that the dates here mean
         * nothing, and it then ignores the true ones beside it.
         */
        $lastmod = Cache::remember('sitemap.index.lastmod.v2', 300, function () {
            $article = Article::where('status', 'published')->max(DB::raw(self::TEXT_DATE));

            return array_map(fn ($at) => Carbon::parse($at)->toIso8601String(), array_filter([
                'sitemap-articles.xml' => $article,
                'sitemap-categories.xml' => $article,
                'sitemap-news.xml' => $article,
                'sitemap-images.xml' => $article,
                'sitemap-guides.xml' => Guide::where('status', 'published')->max(DB::raw(self::TEXT_DATE)),
                'sitemap-products.xml' => Product::where('is_active', true)->max('updated_at'),
                'sitemap-series.xml' => GameSeries::indexable()->max('updated_at'),
                'sitemap-games-sought.xml' => Game::sought()->originals()->max('updated_at'),
            ]));
        });
        // Game sitemaps — paginated, 50,000 URLs per file (Google limit).
        // Game::indexable() is the single rule; it mirrors what the page
        // itself will agree to index, so the sitemap stops submitting URLs
        // that answer with noindex.
        //
        // Only when Google may have all of them, or in sitemap-all.xml.
        $gamesCount = $everything ? Game::indexable()->count() : 0;
        if ($gamesCount > 0) {
            $gamePages = (int) ceil($gamesCount / 50000);
            $gameLastmodRaw = Game::indexable()->max('updated_at');
            $gameLastmodStr = $gameLastmodRaw ? Carbon::parse($gameLastmodRaw)->toIso8601String() : now()->toIso8601String();
            for ($p = 1; $p <= $gamePages; $p++) {
                $filename = "sitemap-games-{$p}.xml";
                $sitemaps[] = $filename;
                $lastmod[$filename] = $gameLastmodStr;
            }
        }

        // Studios, but only once there are any — an empty file in the index is
        // a URL a crawler fetches forever to be told nothing.
        if (Studio::where('indexable', true)->exists()) {
            $sitemaps[] = 'sitemap-studios.xml';
            $studioLastmod = Studio::where('indexable', true)->max('updated_at');
            $lastmod['sitemap-studios.xml'] = $studioLastmod
                ? Carbon::parse($studioLastmod)->toIso8601String()
                : now()->toIso8601String();
        }

        foreach ($sitemaps as $sitemap) {
            $xml .= "  <sitemap>\n";
            $xml .= "    <loc>{$this->frontendUrl}/{$sitemap}</loc>\n";
            if (isset($lastmod[$sitemap])) {
                $xml .= "    <lastmod>{$lastmod[$sitemap]}</lastmod>\n";
            }
            $xml .= "  </sitemap>\n";
        }

        $xml .= '</sitemapindex>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * The same index with every game in it, for Bing.
     *
     * robots.txt names sitemap.xml only, because every crawler reads that line
     * and Google is shown a part of the catalogue. This one is submitted by
     * hand in Bing Webmaster Tools.
     */
    public function everything(): Response
    {
        return $this->index(true);
    }

    /**
     * Static Pages Sitemap
     */
    public function pages(): Response
    {
        $xml = $this->xmlHeader();

        $staticPages = [
            ['/', 'daily', '1.0'],
            ['/news', 'hourly', '0.9'],
            ['/reviews', 'daily', '0.9'],
            ['/hardware', 'daily', '0.9'],
            ['/guides', 'weekly', '0.8'],
            ['/calendar', 'daily', '0.7'],
            ['/games', 'weekly', '0.7'],
            ['/studios', 'weekly', '0.7'],
            ['/reader-reviews', 'daily', '0.5'],
            ['/shop', 'weekly', '0.6'],
            /*
             * /giveaways is not here on purpose.
             *
             * The page answers `noindex, nofollow` — it was the only one of the
             * forty-four in this list that contradicted itself, asking Google to
             * come and then turning it away on arrival. Of the two ways to
             * settle that, the editorial call was to keep the page out of search
             * rather than open it up.
             *
             * If that changes, remove the noindex on app/giveaways/page.tsx
             * first and put the row back second — in that order, so there is
             * never a moment where the sitemap is inviting a crawler to a
             * closed door.
             */

            ['/backlog-advisor', 'monthly', '0.6'],
            ['/lists', 'daily', '0.6'],
            ['/about', 'monthly', '0.5'],
            ['/contact', 'monthly', '0.5'],
            ['/impressum', 'yearly', '0.3'],
            ['/marketing', 'monthly', '0.5'],
            ['/rating-system', 'monthly', '0.4'],
            ['/privacy', 'yearly', '0.2'],
            ['/terms', 'yearly', '0.2'],
            ['/cookies', 'yearly', '0.2'],

            // GTA 6 hub — high-value evergreen pages
            ['/gta6', 'daily', '0.95'],
            ['/gta6/map', 'weekly', '0.9'],
            ['/gta6/characters', 'weekly', '0.9'],
            ['/gta6/vehicles', 'weekly', '0.85'],
            ['/gta6/weapons', 'weekly', '0.85'],
            ['/gta6/everything-we-know', 'weekly', '0.9'],
        ];

        // The pages that are lists of stories change when a story does; for the
        // rest there is no date worth claiming.
        $stories = Article::query()
            ->where('status', 'published')
            ->join('categories', 'categories.id', '=', 'articles.category_id')
            ->selectRaw('categories.type as type, max(coalesce(articles.content_updated_at, articles.published_at, articles.created_at)) as at')
            ->groupBy('categories.type')
            ->pluck('at', 'type');
        $guides = Guide::where('status', 'published')->max(DB::raw(self::TEXT_DATE));
        $changed = array_filter([
            '/' => $stories->max(),
            '/news' => $stories['news'] ?? null,
            '/reviews' => $stories['reviews'] ?? null,
            '/hardware' => $stories['tech'] ?? null,
            '/guides' => $guides,
        ]);

        foreach ($staticPages as [$page, $changefreq, $priority]) {
            $at = isset($changed[$page]) ? Carbon::parse($changed[$page])->toIso8601String() : null;
            $xml .= $this->urlEntry("{$this->frontendUrl}{$page}", $at, $changefreq, $priority);
        }

        // "What comes out in March" is a search of its own, so every month has
        // an address. From the last three to a year ahead, once enough games
        // carry a date in it.
        for ($i = -3; $i <= 12; $i++) {
            $month = now()->startOfMonth()->addMonths($i);
            $dated = app(CalendarVisibility::class)->apply(
                Game::query()->whereNotNull('match_key')->whereBetween('released', [$month->toDateString(), $month->copy()->endOfMonth()->toDateString()])
            )->count();

            if ($dated >= 5) {
                $xml .= $this->urlEntry("{$this->frontendUrl}/calendar/".strtolower($month->format('F-Y')), null, $i < 0 ? 'monthly' : 'daily', $i < 0 ? '0.4' : '0.7');
            }
        }

        // The people who write here. Every byline links to one of these and no
        // sitemap had ever named them.
        User::whereIn('id', Article::where('status', 'published')->select('author_id'))
            ->with('roles')
            ->orderBy('id')
            ->get()
            ->filter(fn (User $user) => $user->isStaff())
            ->each(function (User $user) use (&$xml) {
                $xml .= $this->urlEntry("{$this->frontendUrl}/author/".($user->author_slug ?: $user->username), null, 'weekly', '0.5');
            });

        // GTA 6 character profile pages (vehicles/weapons have no detail pages)
        Gta6Character::where('is_published', true)
            ->select('slug', 'updated_at')
            ->orderBy('slug')
            ->each(function (Gta6Character $character) use (&$xml) {
                $xml .= $this->urlEntry(
                    "{$this->frontendUrl}/gta6/characters/{$character->slug}",
                    $character->updated_at?->toIso8601String(),
                    'monthly',
                    '0.75'
                );
            });

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Articles Sitemap - news, reviews, hardware
     */
    public function articles(): Response
    {
        $xml = $this->xmlHeader();

        $articles = Article::where('status', 'published')
            ->where(fn ($query) => $query->whereNull('is_noindex')->orWhere('is_noindex', false))
            ->with('category:id,type')
            ->select('slug', 'category_id')
            ->selectRaw(self::TEXT_DATE.' as changed_at')
            ->orderByDesc('changed_at')
            ->limit(10000)
            ->get();

        foreach ($articles as $article) {
            $categoryType = $article->category->type ?? 'news';
            $type = self::getArticleTypePath($categoryType);
            $xml .= $this->urlEntry(
                "{$this->frontendUrl}/{$type}/{$article->slug}",
                $article->changed_at ? Carbon::parse($article->changed_at)->toIso8601String() : null,
                'weekly',
                '0.7'
            );
        }

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Category Pages Sitemap
     * Format: /news/gaming, /reviews/aaa-titles, /tech/benchmarks
     */
    public function categories(): Response
    {
        $xml = $this->xmlHeader();

        /*
         * How many published pieces each category actually holds.
         *
         * An archive with nothing in it is not worth a crawl, and submitting it
         * is worse than silence: /reviews/retro, /hardware/benchmarks and
         * /hardware/guides were all in this file with zero articles behind
         * them, and the pages now answer noindex — so the sitemap was asking
         * Google to fetch three URLs that turn it away on arrival.
         *
         * Counted rather than listed. When a category fills up it returns here
         * on the next generation with nobody having to remember it.
         */
        $rows = Article::query()
            ->where('status', 'published')
            ->join('categories', 'categories.id', '=', 'articles.category_id')
            ->selectRaw('categories.slug as slug, count(*) as total, max(coalesce(articles.content_updated_at, articles.published_at, articles.created_at)) as changed')
            ->groupBy('categories.slug')
            ->get();
        $changed = $rows->pluck('changed', 'slug')->map(fn ($at) => Carbon::parse($at)->toIso8601String());
        $counts = $rows->pluck('total', 'slug');

        // News categories - URL format: /news/gaming, DB slug: news-gaming
        $newsCategories = ['gaming', 'pc', 'consoles', 'movies-tv', 'industry', 'e-sport', 'opinions', 'interviews'];
        foreach ($newsCategories as $cat) {
            if (($counts["news-{$cat}"] ?? 0) < 1) {
                continue;
            }
            $xml .= $this->urlEntry("{$this->frontendUrl}/news/{$cat}", $changed["news-{$cat}"], 'daily', '0.6');
        }

        // Review categories - URL format: /reviews/aaa-titles, DB slug:
        // reviews-aaa-titles. `latest` is not among them: it is every review with
        // no filter, so the page names /reviews as its canonical address and a
        // sitemap holds canonical addresses only.
        foreach (['aaa-titles', 'editors-choice', 'indie-gems', 'retro'] as $cat) {
            if (($counts["reviews-{$cat}"] ?? 0) < 1) {
                continue;
            }
            $xml .= $this->urlEntry("{$this->frontendUrl}/reviews/{$cat}", $changed["reviews-{$cat}"], 'daily', '0.6');
        }

        // Hardware categories - URL format: /hardware/benchmarks
        //
        // These were emitted under /tech/ until 17 Aug 2026. The section moved
        // to /hardware and the sitemap was never updated, so four of the
        // seventeen URLs here pointed at pages that answer 404 — measured
        // against production, all four.
        //
        // The slugs are duplicated from the frontend's HARDWARE_CATEGORIES,
        // which is what let them drift in the first place. Worth noting for
        // whoever moves a section next: this list and that one have to be
        // changed together.
        //
        // The DB slug is not the URL segment here: /hardware/news is
        // `tech-tech-news`, because the section's own prefix is `tech` and the
        // category is called `tech-news`. Getting that wrong reads as an empty
        // category and drops a page with 39 articles.
        $hardwareCategories = ['reviews' => 'tech-reviews', 'benchmarks' => 'tech-benchmarks', 'guides' => 'tech-guides', 'news' => 'tech-tech-news'];
        foreach ($hardwareCategories as $cat => $dbSlug) {
            if (($counts[$dbSlug] ?? 0) < 1) {
                continue;
            }
            $xml .= $this->urlEntry("{$this->frontendUrl}/hardware/{$cat}", $changed[$dbSlug], 'weekly', '0.6');
        }

        // Guides have levels in place of categories, and the menu links to the
        // ones that hold a guide.
        $levels = Guide::query()
            ->where('status', 'published')
            ->whereIn('difficulty', ['beginner', 'intermediate', 'advanced'])
            ->selectRaw('difficulty, max('.self::TEXT_DATE.') as changed')
            ->groupBy('difficulty')
            ->toBase()
            ->pluck('changed', 'difficulty');
        foreach ($levels as $level => $at) {
            $xml .= $this->urlEntry("{$this->frontendUrl}/guides/{$level}", Carbon::parse($at)->toIso8601String(), 'weekly', '0.6');
        }

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Guides Sitemap
     */
    public function guides(): Response
    {
        $xml = $this->xmlHeader();

        $guides = Guide::where('status', 'published')
            ->where('is_noindex', false)
            ->select('slug')
            ->selectRaw(self::TEXT_DATE.' as changed_at')
            ->orderByDesc('changed_at')
            ->limit(5000)
            ->get();

        if ($guides->isEmpty()) {
            $xml .= $this->urlEntry("{$this->frontendUrl}/guides", null, 'weekly', '0.8');
        }

        foreach ($guides as $guide) {
            $xml .= $this->urlEntry(
                "{$this->frontendUrl}/guides/{$guide->slug}",
                $guide->changed_at ? Carbon::parse($guide->changed_at)->toIso8601String() : null,
                'monthly',
                '0.6'
            );
        }

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Products Sitemap (Shop)
     */
    public function products(): Response
    {
        $xml = $this->xmlHeader();

        $products = Product::where('is_active', true)
            ->select('slug', 'updated_at')
            ->orderBy('updated_at', 'desc')
            ->limit(5000)
            ->get();

        if ($products->isEmpty()) {
            $xml .= $this->urlEntry("{$this->frontendUrl}/shop", null, 'weekly', '0.6');
        }

        foreach ($products as $product) {
            $xml .= $this->urlEntry(
                "{$this->frontendUrl}/shop/{$product->slug}",
                $product->updated_at->toIso8601String(),
                'weekly',
                '0.5'
            );
        }

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Google News Sitemap (last 48 hours)
     */
    public function news(): Response
    {
        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n";
        $xml .= '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">'."\n";

        // Both ends of the window, not just the lower one.
        //
        // Scheduling here is done with `status = 'scheduled'`, so a *published*
        // article dated in the future is a mistyped date rather than an
        // intention — and with only a lower bound it never leaves this file
        // again, because "later than 48 hours ago" stays true forever. That is
        // what happened: one article dated 14 Nov 2026 sat here from August
        // onward as the sole entry, and Google News rejects a future
        // publication date outright, so the feed was rejected with it.
        $articles = Article::where('status', 'published')
            ->where(fn ($query) => $query->whereNull('is_noindex')->orWhere('is_noindex', false))
            ->whereBetween('published_at', [now()->subHours(48), now()])
            ->with('category:id,type')
            ->select('slug', 'category_id', 'title', 'published_at')
            ->orderBy('published_at', 'desc')
            ->get();

        if ($articles->isEmpty()) {
            $xml .= "  <url>\n";
            $xml .= "    <loc>{$this->frontendUrl}/news</loc>\n";
            $xml .= "    <changefreq>hourly</changefreq>\n";
            $xml .= "    <priority>0.9</priority>\n";
            $xml .= "  </url>\n";
        }

        foreach ($articles as $article) {
            $categoryType = $article->category->type ?? 'news';
            $type = self::getArticleTypePath($categoryType);
            $xml .= "  <url>\n";
            $xml .= "    <loc>{$this->frontendUrl}/{$type}/{$article->slug}</loc>\n";
            $xml .= "    <news:news>\n";
            $xml .= "      <news:publication>\n";
            $xml .= "        <news:name>TechPlay</news:name>\n";
            $xml .= "        <news:language>en</news:language>\n";
            $xml .= "      </news:publication>\n";
            $xml .= '      <news:publication_date>'.$article->published_at->toIso8601String()."</news:publication_date>\n";
            $xml .= '      <news:title>'.htmlspecialchars($article->title)."</news:title>\n";
            $xml .= "    </news:news>\n";
            $xml .= "  </url>\n";
        }

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Image Sitemap
     */
    public function images(): Response
    {
        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n";
        $xml .= '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'."\n";

        $articles = Article::where('status', 'published')
            ->where(fn ($query) => $query->whereNull('is_noindex')->orWhere('is_noindex', false))
            ->whereNotNull('featured_image_url')
            ->with('category:id,type')
            ->select('slug', 'category_id', 'title', 'featured_image_url', 'updated_at')
            ->orderBy('updated_at', 'desc')
            ->limit(5000)
            ->get();

        foreach ($articles as $article) {
            $categoryType = $article->category->type ?? 'news';
            $type = self::getArticleTypePath($categoryType);
            $xml .= "  <url>\n";
            $xml .= "    <loc>{$this->frontendUrl}/{$type}/{$article->slug}</loc>\n";
            $xml .= "    <image:image>\n";
            $xml .= "      <image:loc>{$article->featured_image_url}</image:loc>\n";
            $xml .= '      <image:title>'.htmlspecialchars($article->title)."</image:title>\n";
            $xml .= "    </image:image>\n";
            $xml .= "  </url>\n";
        }

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Game series — one URL per series worth reading.
     *
     * `GameSeries::indexable()` draws the line at three entries with something
     * written about at least one of them, which is the same bar a single game
     * has to clear. Below it the page renders and links out, it is just not
     * announced: a two-game "series" is a list, and a grid of covers with no
     * text is the thin archive that gets a site's crawl budget spent for
     * nothing.
     */
    public function series(): Response
    {
        $xml = $this->xmlHeader();

        GameSeries::indexable()
            ->orderByDesc('games_count')
            ->chunk(1000, function ($series) use (&$xml) {
                foreach ($series as $row) {
                    // A series with more entries is more likely to be what
                    // someone typed; nothing here changes often enough to be
                    // worth more than a monthly recrawl.
                    $priority = $row->games_count >= 10 ? '0.6' : '0.4';
                    $xml .= $this->urlEntry(
                        "{$this->frontendUrl}/games/series/{$row->slug}",
                        $row->updated_at?->toIso8601String(),
                        'monthly',
                        $priority,
                    );
                }
            });

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Hub Pages Sitemap — genre, platform, year, popular tags
     */
    public function hub(): Response
    {
        $xml = $this->xmlHeader();

        $platforms = ['pc', 'playstation', 'ps5', 'xbox', 'nintendo', 'switch', 'mobile'];

        /*
         * Tags that exist in the catalogue, not tags that sound like they
         * should.
         *
         * This list carried twenty and thirteen of them matched no games at
         * all, while every one answered index,follow — so the sitemap invited
         * Google to thirteen empty pages. The vocabulary had moved under it:
         * the August rebuild replaced RAWG's tags with MobyGames', and Steam
         * words like multiplayer, singleplayer, co-op, story-rich, souls-like
         * and pixel-graphics simply do not appear in the data.
         *
         * Seven of the thirteen were mapping bugs rather than missing data and
         * are fixed in lib/gameFacets.ts — "Sci-Fi / Futuristic" against a
         * value stored as "Sci-fi / futuristic" was 18,396 games behind one
         * capital letter.
         *
         * The six with no equivalent are gone from here. Their pages still
         * render, and the frontend noindexes any facet whose shelf comes back
         * empty, so this list does not have to be right forever — it only has
         * to stop asking for pages we know are bare.
         */
        /*
         * Stocked and written for — both, or it does not belong here.
         *
         * A tag page is indexed when it appears in TAG_META on the frontend,
         * which is where its title, H1 and description live; an unwritten facet
         * is a doorway and noindexes itself. This list carried twenty and
         * thirteen of them matched no games at all, so the sitemap was inviting
         * Google to pages that turn it away.
         *
         * Seven were mapping bugs and are fixed in lib/gameFacets.ts. Five more
         * had games but no copy — fantasy with 40,508 of them — and that copy
         * has since been written. Six are gone for good: multiplayer,
         * singleplayer, co-op, story-rich, souls-like and pixel-graphics are
         * Steam's vocabulary, not this catalogue's, and nothing in the data
         * means any of them.
         */
        $popularTags = [
            'open-world', 'first-person', 'third-person', 'sandbox', 'survival',
            'stealth', 'turn-based', 'roguelike', 'metroidvania', 'hack-and-slash',
            'anime', 'sci-fi', 'fantasy', 'post-apocalyptic',
        ];

        foreach (self::GENRES as $genre) {
            $xml .= $this->urlEntry("{$this->frontendUrl}/games/genre/{$genre}", null, 'weekly', '0.7');
        }

        foreach ($platforms as $platform) {
            $xml .= $this->urlEntry("{$this->frontendUrl}/games/platform/{$platform}", null, 'weekly', '0.7');
        }

        // Next year's page is where its announced games stand.
        for ($year = (int) now()->year + 1; $year >= 1990; $year--) {
            $priority = $year >= 2015 ? '0.6' : '0.4';
            $xml .= $this->urlEntry("{$this->frontendUrl}/games/year/{$year}", null, 'monthly', $priority);
        }

        foreach ($popularTags as $tag) {
            $xml .= $this->urlEntry("{$this->frontendUrl}/games/tag/{$tag}", null, 'weekly', '0.6');
        }

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * The games people are looking for now, in a file of their own.
     *
     * Three hundred thousand games go out in alphabetical files, where one that
     * comes out on Friday has the same standing as one from 1987. Two weeks of
     * search visits (December 2026) say what people come for: nearly all of the
     * two thousand that landed on a game landed on one just out or about to be.
     *
     * Game::scopeSought() says which. They are also the only game pages Google
     * may index while config('seo.google_games') is 'sought', and then this is
     * the only file of games in sitemap.xml.
     */
    public function soughtGames(): Response
    {
        $xml = $this->xmlHeader();

        // Without the pages that repeat another: Game::scopeOriginals().
        Game::sought()
            ->originals()
            ->select('id', 'slug', 'updated_at')
            ->orderByDesc('released')
            ->orderBy('id')
            ->limit(50000)
            ->get()
            ->filter(fn (Game $game) => preg_match('/[a-z0-9]/i', (string) $game->slug))
            ->each(function (Game $game) use (&$xml) {
                $xml .= $this->urlEntry($this->gameUrl($game->slug), $game->updated_at?->toIso8601String(), 'weekly', '0.9');
            });

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Games Sitemap (paginated — 50,000 per file)
     */
    public function games(int $page = 1): Response
    {
        $perPage = 50000;

        // A page beyond the catalogue is not an empty sitemap, it is a page
        // that does not exist.
        //
        // Until 17 Aug 2026 this returned "<urlset></urlset>" with a 200 for
        // any page number at all. It went unnoticed because static files in
        // public/ answered first — and the moment those were pruned, the route
        // began serving empty sitemaps for pages 4 and 5, which is exactly what
        // the pruning had just removed. A crawler holding an old URL would keep
        // fetching them and be told, with a 200, that they are still valid.
        $total = Game::indexable()->count();
        $lastPage = max(1, (int) ceil($total / $perPage));

        if ($page > $lastPage) {
            abort(404);
        }

        $xml = $this->xmlHeader();

        /*
         * Walked by slug rather than by OFFSET.
         *
         * `each()` reads in chunks of a thousand, and with an OFFSET on the
         * query every one of those chunks re-walked the whole distance from the
         * start — fifty queries per file, the last of them stepping over a
         * quarter of a million index entries to reach its first row. Page five
         * cost 226,693 buffer reads a chunk; the same rows reached by seeking
         * past the previous slug cost 894.
         *
         * That was the most expensive statement on this database: 23,278 calls
         * over twelve days for about 2.8 hours of it, because every crawler
         * request for a games sitemap paid the walk again.
         *
         * Safe because `slug` carries a unique index — with duplicates, `>`
         * would step over the rows sharing a slug with the last one read.
         */
        $after = $page > 1
            ? Game::indexable()->orderBy('slug')->offset(($page - 1) * $perPage - 1)->limit(1)->value('slug')
            : null;

        /*
         * The pages that repeat another are stepped over here, not in the
         * query: the walk is answered from the index alone, and one condition
         * the index does not hold took each batch from 0.6 to 900 ms.
         */
        $copies = Game::whereNotNull('copy_of')->pluck('slug')->flip();

        $remaining = $perPage;

        while ($remaining > 0) {
            $batch = Game::indexable()
                ->select('slug', 'updated_at')
                ->when($after !== null, fn ($q) => $q->where('slug', '>', $after))
                ->orderBy('slug')
                ->limit(min(1000, $remaining))
                ->get();

            if ($batch->isEmpty()) {
                break;
            }

            foreach ($batch as $game) {
                // Skip junk slugs like "-", "_", "_____" that survived import
                if (! preg_match('/[a-z0-9]/i', (string) $game->slug) || isset($copies[$game->slug])) {
                    continue;
                }
                $xml .= $this->urlEntry(
                    $this->gameUrl($game->slug),
                    $game->updated_at?->toIso8601String(),
                    'monthly',
                    '0.8'
                );
            }

            $after = $batch->last()->slug;
            $remaining -= $batch->count();
        }

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * The studios worth crawling.
     *
     * 56,911 have a page, because every game page links to its studio and a
     * link that 404s is worse than a thin page. Only the 31,536 with two games
     * or something written about them go in here — `indexable` carries that
     * decision, and the studio page sends the rest `noindex, follow` so the
     * links out of them still count.
     */
    /**
     * The Guild Wars 2 reference.
     *
     * Its own file rather than more lines in sitemap-hub.xml, for the same
     * reason the game series got one: a section this new is one whose indexing
     * you want to be able to read on its own in Search Console.
     *
     * Only the public half: the front door, the reference and the guides. The
     * pages about somebody's own account carry noindex, and listing them would be
     * asking Google to fetch thirteen empty pages.
     *
     * Every URL carries the item id. Names in this catalogue are not unique —
     * 74,265 items share 51,604 names and one appears 135 times — so the slug
     * is for the reader and the id is the identity.
     */
    public function gw2(): Response
    {
        $xml = $this->xmlHeader();

        foreach (['/gw2', '/gw2/database', '/gw2/database/masteries', '/gw2/database/insights', '/gw2/whats-new'] as $path) {
            $xml .= $this->urlEntry("{$this->frontendUrl}{$path}", null, 'weekly', '0.7');
        }

        /*
         * One page per map with mastery insights — a few dozen, each a complete
         * reference with waypoint codes, so all of them rather than a reviewed
         * subset. Same slug rule as MasteryInsights::slug().
         */
        DB::table('gw2_reference')
            ->where('kind', 'continent_maps')
            ->orderBy('ref_id')
            ->get(['ref_id', 'name', 'payload'])
            ->filter(fn ($map) => (json_decode($map->payload, true)['mastery_points'] ?? []) !== [])
            ->each(function ($map) use (&$xml) {
                $path = '/gw2/database/insights/'.$map->ref_id.'-'.MasteryInsights::slug((string) $map->name);
                $xml .= $this->urlEntry("{$this->frontendUrl}{$path}", null, 'monthly', '0.6');
            });

        /*
         * The editorial guides first and highest.
         *
         * §20 calls these the acquisition model — public pages that personalise
         * after connection — and the recipe pages below are a reference. A
         * priority is only a hint, but the ordering says which of the two this
         * section is actually for.
         */
        if (Schema::hasTable('gw2_guides')) {
            $guides = DB::table('gw2_guides')
                ->where('is_published', true)
                ->orderBy('family')
                ->orderBy('sort_order')
                ->get(['family', 'slug', 'updated_at']);

            // The index that links them all, only while it has something to
            // list — with no guide published the page is a 404.
            if ($guides->isNotEmpty()) {
                $xml .= $this->urlEntry("{$this->frontendUrl}/gw2/guides", null, 'weekly', '0.8');
            }

            foreach ($guides as $guide) {
                $xml .= $this->urlEntry(
                    "{$this->frontendUrl}/gw2/{$guide->family}/{$guide->slug}",
                    $guide->updated_at ? Carbon::parse($guide->updated_at)->toIso8601String() : null,
                    'monthly',
                    '0.8'
                );
            }
        }

        /*
         * Walked in id order with a cursor rather than by OFFSET. Thirteen
         * thousand rows is not enough for that to matter on its own, but the
         * join makes each page progressively more expensive to skip past and
         * the pattern is the one the games sitemap already uses.
         */
        /*
         * The same query the API pages, called through the same method so the
         * sitemap cannot list a URL the index never reaches — and narrowed to
         * the reviewed set, because a sitemap is a request to index rather than
         * a map of what exists. Everything else stays reachable and crawlable;
         * it is simply `noindex, follow`.
         */
        Gw2PublicController::craftableQuery(indexableOnly: true)
            ->orderBy('id')
            ->select(['id', 'name'])
            ->each(function ($item) use (&$xml) {
                $slug = trim(preg_replace('/-+/', '-', preg_replace('/[^a-z0-9]+/', '-', mb_strtolower($item->name))), '-');

                // A name of nothing but punctuation slugs to an empty string.
                // The id alone is still a working URL, so it gets one.
                $path = $slug === ''
                    ? "/gw2/database/crafting/{$item->id}"
                    : "/gw2/database/crafting/{$item->id}-{$slug}";

                $xml .= $this->urlEntry("{$this->frontendUrl}{$path}", null, 'monthly', '0.5');
            });

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Is there a Guild Wars 2 catalogue to name?
     *
     * Shared with GenerateSitemap for the reason the lists check is shared: the
     * index and the writer have to agree exactly, or the index names a file
     * nothing ever writes.
     */
    public static function hasGw2Catalogue(): bool
    {
        return Schema::hasTable('gw2_recipes') && DB::table('gw2_recipes')->exists();
    }

    public function studios(): Response
    {
        $xml = $this->xmlHeader();

        Studio::where('indexable', true)
            ->select('slug', 'updated_at')
            ->orderByDesc('games_count')
            ->each(function (Studio $studio) use (&$xml) {
                if (! preg_match('/[a-z0-9]/i', (string) $studio->slug)) {
                    return;
                }

                $xml .= $this->urlEntry(
                    "{$this->frontendUrl}/studios/{$studio->slug}",
                    $studio->updated_at?->toIso8601String(),
                    'monthly',
                    '0.6'
                );
            });

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    /**
     * Is there a single list worth naming in a sitemap?
     *
     * Shared with GenerateSitemap on purpose. The index and the writer have to
     * agree exactly, or the index names a file nothing ever writes — which is
     * how sitemap-videos.xml outlived its own section.
     */
    public static function hasPublishedLists(): bool
    {
        return self::publishedLists()->exists();
    }

    /**
     * The lists a stranger can open and a search engine should be sent to.
     *
     * A removed account keeps its list, but the page signs it "a removed
     * account" and asks not to be indexed, so it is not named here either:
     * /lists/deleted_user_95/comfort-games was in the sitemap on 31 Dec 2026.
     */
    private static function publishedLists(): Builder
    {
        return GameList::query()
            ->where('is_public', true)
            ->where('is_draft', false)
            ->whereHas('items')
            ->whereHas('user', fn (Builder $user) => $user->where('email', 'not like', '%@deleted.techplay.gg'));
    }

    /**
     * Published member lists.
     *
     * Only the ones a stranger can actually open: a draft or a private list
     * answers 404 at its public URL, and a sitemap full of 404s is worse than
     * one that never mentioned them.
     *
     * An empty list is left out too. It is a real page, but it is a page with
     * nothing on it, and four of the first seven lists on this site were empty.
     */
    public function lists(): Response
    {
        $xml = $this->xmlHeader();

        self::publishedLists()
            ->with('user:id,username')
            ->select('id', 'user_id', 'slug', 'updated_at')
            ->orderByDesc('updated_at')
            ->each(function (GameList $list) use (&$xml) {
                if (blank($list->user?->username) || blank($list->slug)) {
                    return;
                }

                $xml .= $this->urlEntry(
                    "{$this->frontendUrl}/lists/{$list->user->username}/{$list->slug}",
                    $list->updated_at?->toIso8601String(),
                    'weekly',
                    '0.6'
                );
            });

        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml');
    }

    // ========== Help centre (help.techplay.gg) ==========

    /*
     * The help centre is a different hostname, so it needs its own pair.
     *
     * A sitemap may only list URLs on the host that serves it. Everything above
     * is built from `config('app.site_url')` — techplay.gg — and adding help
     * pages to any of those files would produce a sitemap listing a hostname it
     * does not belong to, which Google refuses outright unless both hosts are
     * verified as the same property. There is no `sitemap-help.xml` on the main
     * site and there must not be one.
     *
     * These two are reached at `help.techplay.gg/sitemap.xml` and
     * `/robots.txt`, mapped there by nginx on that server block. They are the
     * only place in this controller where the base URL is not `$this->frontendUrl`.
     */

    public function helpRobots(): Response
    {
        $base = rtrim((string) config('app.help_url'), '/');

        $content = implode("\n", [
            'User-agent: *',
            'Allow: /',
            '',
            // Search result pages are thin, infinite and duplicate the answers
            // they point at. Google asks not to be sent into them, and a crawl
            // budget spent on ?q= permutations is budget not spent on answers.
            'Disallow: /search',
            '',
            'Sitemap: '.$base.'/sitemap.xml',
            '',
        ]);

        // An hour, and no session. The main site's robots.txt was being fetched
        // 33 times a day because the web middleware attached a cookie to it and
        // made it uncacheable — for the crawler and for Cloudflare both. This
        // route is registered outside that group for the same reason.
        return response($content, 200)
            ->header('Content-Type', 'text/plain; charset=UTF-8')
            ->header('Cache-Control', 'public, max-age=3600');
    }

    public function helpSitemap(): Response
    {
        $base = rtrim((string) config('app.help_url'), '/');
        $xml = $this->xmlHeader();

        $xml .= $this->urlEntry($base.'/', null, 'weekly', '0.8');

        /*
         * `visible()`, not `published()`.
         *
         * An answer's URL carries its topic's slug, so a published answer
         * inside a hidden topic has no reachable address — the topic page 404s
         * around it. Listing it would hand Google a URL the site itself does
         * not serve, which is how a section earns a coverage error for pages
         * nobody meant to publish.
         */
        $topics = HelpCategory::published()
            ->whereHas('articles', fn ($q) => $q->published()->where('is_noindex', false))
            ->orderBy('sort_order')
            ->get(['slug', 'updated_at']);

        foreach ($topics as $topic) {
            $xml .= $this->urlEntry(
                $base.'/'.$topic->slug,
                $topic->updated_at?->toIso8601String(),
                'weekly',
                '0.7'
            );
        }

        $answers = HelpArticle::visible()
            ->where('is_noindex', false)
            ->with('category:id,slug')
            ->orderBy('help_category_id')
            ->orderBy('sort_order')
            ->get(['id', 'help_category_id', 'slug', 'updated_at']);

        foreach ($answers as $answer) {
            $xml .= $this->urlEntry(
                $base.'/'.$answer->category->slug.'/'.$answer->slug,
                $answer->updated_at?->toIso8601String(),
                'monthly',
                '0.6'
            );
        }

        $xml .= '</urlset>';

        return response($xml, 200)
            ->header('Content-Type', 'application/xml')
            ->header('Cache-Control', 'public, max-age=300');
    }

    // ========== Helper Methods ==========

    private function xmlHeader(): string
    {
        return '<?xml version="1.0" encoding="UTF-8"?>'."\n".
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
    }

    /**
     * A game's address, escaped. 225 slugs carry a letter outside ASCII
     * ("metal-gear-solid-δ-snake-eater"), and a sitemap is to give those the
     * way a browser sends them.
     */
    private function gameUrl(string $slug): string
    {
        return "{$this->frontendUrl}/games/".rawurlencode($slug);
    }

    private function urlEntry(string $loc, ?string $lastmod = null, string $changefreq = 'weekly', string $priority = '0.5'): string
    {
        $xml = "  <url>\n";
        $xml .= "    <loc>{$loc}</loc>\n";
        if ($lastmod) {
            $xml .= "    <lastmod>{$lastmod}</lastmod>\n";
        }
        $xml .= "    <changefreq>{$changefreq}</changefreq>\n";
        $xml .= "    <priority>{$priority}</priority>\n";
        $xml .= "  </url>\n";

        return $xml;
    }

    public static function getArticleTypePath(string $type): string
    {
        return match ($type) {
            'review', 'reviews' => 'reviews',
            'hardware', 'tech' => 'hardware',
            'guide', 'guides' => 'guides',
            default => 'news',
        };
    }
}
