<?php

namespace App\Services;

use App\Models\AnalyticsBreakdown;
use App\Models\Article;
use App\Models\Guide;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * How many people read a piece, from our own count.
 *
 * Not `articles.views`: that rises every time the page is asked for, by anyone,
 * and in the first days of 2027 it said 53 where six people had read the story.
 * The daily count leaves robots out.
 *
 * A reader is counted once a day, so somebody who comes back tomorrow counts
 * again. That is as close as it gets without keeping an identifier. The count
 * began on 9 September 2026; what was read before that is not in it.
 */
class Readers
{
    /** `categories.type` to the address readers see. */
    public const PATHS = ['news' => 'news', 'reviews' => 'reviews', 'tech' => 'hardware', 'guides' => 'guides'];

    /** The address the counter files a piece under. */
    public static function path(Model $piece): ?string
    {
        $section = self::PATHS[$piece instanceof Guide ? 'guides' : (string) $piece->category?->type] ?? null;

        return $section && filled($piece->slug) ? "/{$section}/{$piece->slug}" : null;
    }

    /**
     * @param  iterable<Model>  $pieces
     * @return array<string, int> readers since publication, by address
     */
    public static function of(iterable $pieces): array
    {
        $paths = collect($pieces)->map(fn (Model $piece) => static::path($piece))->filter()->values();

        return static::pages()
            ->whereIn('value', $paths)
            ->groupBy('value')
            ->selectRaw('value, sum(visitors) as readers')
            ->pluck('readers', 'value')
            ->map(fn ($readers) => (int) $readers)
            ->all();
    }

    /** The same number as a column, for a list that is sorted by it. */
    public static function column(string $section, string $table): Builder
    {
        return static::pages()
            ->selectRaw('coalesce(sum(visitors), 0)')
            ->whereRaw("value = ? || {$table}.slug", ["/{$section}/"]);
    }

    /** Everything read in a section, its old pieces included. */
    public static function section(string $section, int $days = 30): int
    {
        return (int) static::pages($days)->where('value', 'like', "/{$section}/%")->sum('visitors');
    }

    /**
     * What was read most, whenever it was published.
     *
     * @return Collection<int, array{piece: Model, readers: int}>
     */
    public static function top(int $days = 30, int $limit = 5): Collection
    {
        $read = static::pages($days)
            ->where(function ($q) {
                foreach (self::PATHS as $path) {
                    $q->orWhere('value', 'like', "/{$path}/%");
                }
            })
            ->groupBy('value')
            ->selectRaw('value, sum(visitors) as readers')
            ->orderByDesc('readers')
            // More than we show: `/news/gaming` is a section, not a story.
            ->limit($limit * 8)
            ->pluck('readers', 'value');

        $slugs = $read->keys()->map(fn (string $path) => basename($path));

        return Article::query()->select(['id', 'title', 'slug', 'status', 'category_id', 'featured_image_url'])->with('category:id,type')
            ->where('status', 'published')->whereIn('slug', $slugs)->get()->toBase()
            ->concat(Guide::query()->select(['id', 'title', 'slug', 'status', 'featured_image_url'])
                ->where('status', 'published')->whereIn('slug', $slugs)->get())
            ->map(fn (Model $piece) => ['piece' => $piece, 'readers' => (int) ($read[static::path($piece)] ?? 0)])
            ->where('readers', '>', 0)
            ->sortByDesc('readers')
            ->take($limit)
            ->values();
    }

    private static function pages(?int $days = null): Builder
    {
        return AnalyticsBreakdown::query()
            ->where('kind', 'page')
            ->when($days, fn ($q) => $q->where('day', '>=', today()->subDays($days - 1)->toDateString()));
    }
}
