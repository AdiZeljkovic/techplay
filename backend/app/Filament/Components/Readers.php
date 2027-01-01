<?php

namespace App\Filament\Components;

use App\Models\AnalyticsBreakdown;
use App\Models\Article;
use App\Models\Guide;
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
 * again. That is as close as it gets without keeping an identifier.
 */
class Readers
{
    /**
     * @param  iterable<Model>  $pieces
     * @return array<string, int> readers since publication, by address
     */
    public static function of(iterable $pieces): array
    {
        $paths = collect($pieces)->map(fn (Model $piece) => static::path($piece))->filter()->values();

        return AnalyticsBreakdown::query()
            ->where('kind', 'page')
            ->whereIn('value', $paths)
            ->groupBy('value')
            ->selectRaw('value, sum(visitors) as readers')
            ->pluck('readers', 'value')
            ->map(fn ($readers) => (int) $readers)
            ->all();
    }

    /**
     * What was read most, whenever it was published.
     *
     * @return Collection<int, array{title: string, url: string, readers: int}>
     */
    public static function top(int $days = 30, int $limit = 5): Collection
    {
        $sections = collect(Desk::all())->pluck('path');

        $read = AnalyticsBreakdown::query()
            ->where('kind', 'page')
            ->where('day', '>=', today()->subDays($days - 1)->toDateString())
            ->where(fn ($q) => $sections->each(fn ($path) => $q->orWhere('value', 'like', "/{$path}/%")))
            ->groupBy('value')
            ->selectRaw('value, sum(visitors) as readers')
            ->orderByDesc('readers')
            // More than we show: `/news/gaming` is a section, not a story.
            ->limit($limit * 8)
            ->pluck('readers', 'value');

        $slugs = $read->keys()->map(fn (string $path) => basename($path));

        return Article::query()->select(['id', 'title', 'slug', 'status', 'category_id'])->with('category:id,type')
            ->where('status', 'published')->whereIn('slug', $slugs)->get()->toBase()
            ->concat(Guide::query()->select(['id', 'title', 'slug', 'status'])
                ->where('status', 'published')->whereIn('slug', $slugs)->get())
            ->map(fn (Model $piece) => [
                'title' => (string) $piece->title,
                'url' => (string) Desk::siteUrl($piece),
                'readers' => (int) ($read[static::path($piece)] ?? 0),
            ])
            ->where('readers', '>', 0)
            ->sortByDesc('readers')
            ->take($limit)
            ->values();
    }

    /** The address the counter files a piece under. */
    public static function path(Model $piece): ?string
    {
        $section = Desk::of($piece)['path'] ?? null;

        return $section ? "/{$section}/{$piece->slug}" : null;
    }
}
