<?php

namespace App\Models;

use App\Services\CacheService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class PageSeo extends Model
{
    /**
     * Drop the cached copies of one page's SEO.
     *
     * The endpoint caches under two keys for an hour — `page_seo.all` and
     * `page_seo.path.<md5 of the path>` — and knowing that was spread across
     * the admin pages. Two console commands guessed at it, forgot keys that do
     * not exist, and wrote correct rows that the API then served stale for an
     * hour while everybody rebuilt the frontend wondering why nothing changed.
     */
    public static function forgetCache(?string $path = null): void
    {
        Cache::forget('page_seo.all');

        if ($path !== null) {
            Cache::forget('page_seo.path.'.md5('/'.ltrim($path, '/')));
        }
    }

    /** Where an editor writes `{games}`, the page prints how many there are. */
    public const GAMES = '{games}';

    /**
     * `{year}`: the year people are asking about.
     *
     * Forty titles carried a typed 2026 and all of them would have been a year
     * old on the same night. It turns a month early, because "game release
     * dates 2027" is what December searches for.
     */
    public const YEAR = '{year}';

    private const TEXTS = ['meta_title', 'meta_description', 'og_title', 'og_description'];

    /**
     * The row as a page prints it, with the count of the day in place.
     *
     * Filled on the way out rather than on save, so the admin form keeps the
     * placeholder and a cleaned-up catalogue corrects every page by itself.
     */
    public function printed(): static
    {
        $row = clone $this;

        foreach (self::TEXTS as $column) {
            if (filled($row->{$column})) {
                $row->{$column} = self::words($row->{$column});
            }
        }

        return $row;
    }

    /** One line with its placeholders filled in. */
    public static function words(string $text): string
    {
        if (str_contains($text, self::GAMES)) {
            $text = str_replace(self::GAMES, self::gamesInWords(), $text);
        }

        return str_replace(self::YEAR, self::year(), $text);
    }

    public static function year(): string
    {
        return (string) now()->addMonthNoOverflow()->year;
    }

    /** "341,000+": rounded down to the thousand, so it is never an overstatement. */
    public static function gamesInWords(): string
    {
        $count = Cache::flexible('catalogue.count.v1', [CacheService::TTL_DAY, CacheService::TTL_DAY * 2], fn (): int => Game::count());

        return $count < 1000 ? number_format($count) : number_format(intdiv($count, 1000) * 1000).'+';
    }

    protected $table = 'page_seo';

    protected $fillable = [
        'page_path',
        'page_name',
        'meta_title',
        'meta_description',
        'meta_keywords',
        'og_title',
        'og_description',
        'og_image',
        'canonical_url',
        'is_noindex',
    ];

    protected $casts = [
        'is_noindex' => 'boolean',

        /*
         * The admin field is a `TagsInput`, so this column has always held JSON
         * — `[]` when empty, `["gaming news 2026", …]` when filled — and without
         * a cast it left the model as the raw string. Every consumer then had to
         * guess: `lib/seo.ts` guessed "comma-separated" and called `.split(',')`
         * on it, which turned `[]` into the single keyword `[]` and shipped
         * `<meta name="keywords" content="[]">` on every page of the site.
         *
         * Casting here fixes it for everything that reads the model at once,
         * rather than for the one consumer that happened to be looked at.
         */
        'meta_keywords' => 'array',
    ];

    /**
     * Get SEO data for a specific page path
     */
    public static function getForPath(string $path): ?self
    {
        return static::where('page_path', $path)->first();
    }

    /**
     * Get all page SEO as array keyed by path
     */
    public static function getAllAsArray(): array
    {
        return static::all()->keyBy('page_path')->toArray();
    }
}
