<?php

namespace App\Services;

use App\Models\Category;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/**
 * Cache Service
 * Centralized caching logic for API responses.
 *
 * Usage:
 * $data = CacheService::remember('home_data', fn() => $this->getHomeData());
 */
class CacheService
{
    // Cache TTL in seconds
    const TTL_SHORT = 60;          // 1 minute

    const TTL_MEDIUM = 300;        // 5 minutes

    const TTL_LONG = 3600;         // 1 hour

    const TTL_DAY = 86400;         // 24 hours

    const TTL_WEEK = 604800;       // 7 days (for realm list, rarely changes)

    // Cache key prefixes
    const PREFIX_API = 'api:';

    const PREFIX_HOME = 'home:';

    const PREFIX_NEWS = 'news:';

    const PREFIX_REVIEWS = 'reviews:';

    const PREFIX_USER = 'user:';

    /**
     * Remember a value in cache
     */
    public static function remember(string $key, callable $callback, int $ttl = self::TTL_MEDIUM): mixed
    {
        return Cache::remember($key, $ttl, $callback);
    }

    /**
     * Forget a cached value
     */
    public static function forget(string $key): bool
    {
        return Cache::forget($key);
    }

    /*
     * ── Article caches ────────────────────────────────────────────────────
     *
     * One place where an article cache key is spelled, because the last time
     * there were two the site quietly stopped showing edits. A controller was
     * bumped to write `news.show.v3.{slug}` while the observer went on clearing
     * `news.show.v2.{slug}`; nothing failed and nothing was logged. A
     * journalist added a picture to a published article, saved it, and the page
     * kept serving the hour-old copy without one. Reviews and every listing had
     * drifted the same way.
     *
     * What stood here before was worse than the drift: a `forgetPattern($prefix)`
     * that ignored its argument and called `Cache::flush()`, beside three
     * clearXCache() helpers. Nothing in the application called any of them, so
     * the cache was never actually emptied — but the next person to reach for
     * the obvious-looking method would have emptied all of it under live
     * traffic. Removed rather than repaired: the store is `file`, which has no
     * prefix scan to implement them with.
     */

    /** Bump this once and every reader and writer moves together. */
    public const ARTICLE_VERSION = 'v3';

    /**
     * Sections backed by the Article model. One article may be reachable under
     * any of them, so clearing it clears all three.
     *
     * Guides are not here: they are their own model with their own observer,
     * and their key is the singular `guide.show.…`. They never drifted.
     */
    public const ARTICLE_TYPES = ['news', 'tech', 'reviews'];

    /**
     * Sections with cached listings. Guides and help have one each, even
     * though neither is an Article — which is why this list is separate from
     * ARTICLE_TYPES above rather than derived from it.
     */
    public const LISTING_TYPES = ['news', 'tech', 'reviews', 'guides', 'help'];

    /** The cached single article — bounded by slug, so it clears exactly. */
    public static function articleShowKey(string $type, string $slug): string
    {
        return "{$type}.show.".self::ARTICLE_VERSION.".{$slug}";
    }

    /**
     * The same arrangement for games, for the same reason.
     *
     * `games.show.v4.{slug}` was spelled out in four places across the observer
     * and the controller — the exact shape that let the article key drift.
     *
     * v7 added the store and social links and the related games; v6 before it
     * added what the rewritten page draws —
     * how long the game takes, its languages, its modes. The bump is not
     * housekeeping: the page reads `languages.length` off the payload, so a
     * reader served a v5 copy gets a crashed page rather than a section that
     * is merely missing. Any change to the shape of the show payload changes
     * this constant, in the same commit.
     */
    public const GAME_VERSION = 'v8';

    public static function gameShowKey(string $slug): string
    {
        return 'games.show.'.self::GAME_VERSION.".{$slug}";
    }

    /**
     * And the same for studios, for the same reason and after the same mistake.
     *
     * The studio payload gained `years` and the key stayed `v1`, so every studio
     * anyone had already visited kept serving a copy without it — the section
     * simply did not appear, on exactly the pages that get looked at most. Any
     * change to the shape of that payload changes this constant, in the same
     * commit.
     */
    public const STUDIO_VERSION = 'v2';

    public static function studioShowKey(string $slug): string
    {
        return 'studios.show.'.self::STUDIO_VERSION.".{$slug}";
    }

    /** Past this a listing has no next page; see GameController::DEEPEST_PAGE for the measurement. */
    public const DEEPEST_PAGE = 500;

    /**
     * A listing's cache key: its section, that section's generation, and then
     * whatever tells one variant from another.
     *
     * Listings used to be written down in a register as they were cached, and
     * publishing cleared whatever the register named. It was capped at 500
     * keys, so that a crawler walking `?search=` could not grow it for ever —
     * which meant the 501st variant pushed a real one out, and that page then
     * kept showing the list as it was for the rest of its hour, with the new
     * article missing from it. Pages times categories gets a section past 500
     * without any help from a crawler.
     *
     * A generation has no list to fall out of. Publishing raises the number,
     * every key written before stops being asked for, and Redis expires it on
     * its own. Replaced in the review of 30 Dec 2026.
     */
    public static function listingKey(string $type, string $variant): string
    {
        return "{$type}.index.g".(int) Cache::get("listing-gen.{$type}", 0).'.'.$variant;
    }

    /**
     * What a listing was asked for, cut to size before any of it reaches a key
     * or a query: the page, one filter, and the search.
     *
     * Written back onto the request, because the query below reads it from
     * there — a key built from one value and a query from another is how a
     * cache ends up serving the wrong page under the right name.
     *
     * @return array{int, string, string}
     */
    public static function listingInput(Request $request, string $filter): array
    {
        $word = fn (string $key, int $most): string => is_scalar($value = $request->input($key, ''))
            ? mb_substr(trim((string) $value), 0, $most)
            : '';

        $page = max(1, min(self::DEEPEST_PAGE, (int) $request->input('page', 1)));
        $chosen = $word($filter, 80) ?: 'all';
        $search = $word('search', 100);

        $request->merge(['page' => $page, $filter => $chosen, 'search' => $search]);

        return [$page, $chosen, $search];
    }

    /** Drop one article from every section that could be serving it. */
    public static function forgetArticle(string $slug): void
    {
        foreach (self::ARTICLE_TYPES as $type) {
            Cache::forget(self::articleShowKey($type, $slug));
        }
    }

    /** Retire every listing of a section, or of all of them: see listingKey(). */
    public static function forgetListings(?string $type = null): void
    {
        foreach ($type ? [$type] : self::LISTING_TYPES as $section) {
            Cache::increment("listing-gen.{$section}");
        }
    }

    /**
     * Generate a unique cache key for paginated requests
     */
    public static function paginatedKey(string $prefix, int $page, int $perPage, ?string $filter = null): string
    {
        $key = "{$prefix}page:{$page}:per:{$perPage}";
        if ($filter) {
            $key .= ":filter:{$filter}";
        }

        return $key;
    }

    // ========================================================================
    // ADMIN PANEL DROPDOWN CACHING
    // ========================================================================

    const PREFIX_ADMIN = 'admin:';

    const TTL_ADMIN_DROPDOWN = 3600; // 1 hour for admin dropdowns

    /**
     * Get cached authors for Filament dropdown
     * Returns: ['id' => 'display_name', ...]
     */
    public static function getAuthors(): array
    {
        return self::remember(self::PREFIX_ADMIN.'authors', function () {
            return User::role(['Super Admin', 'Editor', 'Editor-in-Chief', 'Journalist', 'Moderator'])
                ->get()
                ->mapWithKeys(fn ($user) => [$user->id => $user->display_name ?: $user->username])
                ->toArray();
        }, self::TTL_ADMIN_DROPDOWN);
    }

    /**
     * Get cached categories for Filament dropdown
     * Returns: ['id' => 'name', ...]
     */
    public static function getCategories(): array
    {
        return self::remember(self::PREFIX_ADMIN.'categories', function () {
            return Category::orderBy('type')->orderBy('name')
                ->get()
                ->mapWithKeys(fn ($category) => [$category->id => $category->name.' ('.$category->type.')'])
                ->toArray();
        }, self::TTL_ADMIN_DROPDOWN);
    }

    /**
     * Clear admin dropdown caches
     * Call this when users or roles are updated
     */
    public static function clearAdminDropdowns(): void
    {
        self::forget(self::PREFIX_ADMIN.'authors');
        self::forget(self::PREFIX_ADMIN.'categories');
    }
}
