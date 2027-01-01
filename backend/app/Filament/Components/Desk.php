<?php

namespace App\Filament\Components;

use App\Filament\Resources\GuideResource;
use App\Filament\Resources\NewsResource;
use App\Filament\Resources\ReviewResource;
use App\Filament\Resources\TechResource;
use App\Models\Article;
use App\Models\Guide;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * The four desks, and which one a piece of writing belongs to.
 *
 * News, reviews and hardware are all `Article`, told apart by the type of their
 * category, and each has its own screen whose query admits only that type. A
 * link built with the wrong one opens a 404, which is what the dashboard's
 * "best this month" did whenever a review was the best.
 */
class Desk
{
    /** @return array<string, array{resource: class-string, name: string, path: string}> */
    public static function all(): array
    {
        return [
            'news' => ['resource' => NewsResource::class, 'name' => 'News story', 'path' => 'news'],
            'reviews' => ['resource' => ReviewResource::class, 'name' => 'Review', 'path' => 'reviews'],
            'tech' => ['resource' => TechResource::class, 'name' => 'Hardware piece', 'path' => 'hardware'],
            'guides' => ['resource' => GuideResource::class, 'name' => 'Guide', 'path' => 'guides'],
        ];
    }

    /** @return array{resource: class-string, name: string, path: string}|null */
    public static function of(Model $piece): ?array
    {
        return static::all()[$piece instanceof Guide ? 'guides' : (string) $piece->category?->type] ?? null;
    }

    /** The edit screen, or null for somebody who may not edit it. */
    public static function editUrl(Model $piece): ?string
    {
        $resource = static::of($piece)['resource'] ?? null;

        return $resource && $resource::canEdit($piece)
            ? $resource::getUrl('edit', ['record' => $piece])
            : null;
    }

    /** Where a reader finds it. */
    public static function siteUrl(Model $piece): ?string
    {
        $path = static::of($piece)['path'] ?? null;

        return $path && filled($piece->slug) && $piece->status === 'published'
            ? config('app.site_url').'/'.$path.'/'.$piece->slug
            : null;
    }

    /** Where the Studio starts a video from this piece; it reads the public page. */
    public static function studioUrl(Model $piece): ?string
    {
        $page = static::siteUrl($piece);

        return $page ? config('app.studio_url').'/new?url='.rawurlencode($page) : null;
    }

    /**
     * What the newsroom saved last, for the top bar.
     *
     * Never the body: this runs on every screen, and an article's text is the
     * one heavy column it has.
     *
     * @return Collection<int, array{title: string, meta: string, url: string}>
     */
    public static function recent(int $limit = 6): Collection
    {
        $articles = Article::query()
            ->select(['id', 'title', 'slug', 'status', 'category_id', 'author_id', 'updated_at'])
            ->with('category:id,type')
            ->latest('updated_at')
            ->limit($limit)
            ->get();

        $guides = Guide::query()
            ->select(['id', 'title', 'slug', 'status', 'author_id', 'updated_at'])
            ->latest('updated_at')
            ->limit($limit)
            ->get();

        return $articles->toBase()->concat($guides)
            ->sortByDesc('updated_at')
            ->take($limit)
            ->map(fn (Model $piece): array => [
                'title' => (string) $piece->title,
                'meta' => (static::of($piece)['name'] ?? '').', '
                    .strtolower(static::states()[$piece->status] ?? (string) $piece->status).', '
                    .$piece->updated_at?->diffForHumans(),
                'url' => static::editUrl($piece),
            ])
            ->filter(fn (array $row): bool => $row['url'] !== null)
            ->values();
    }

    /** @return array<string, string> what the admin calls each state */
    public static function states(): array
    {
        return [
            'draft' => 'Draft',
            'ready_for_review' => 'Pending review',
            'scheduled' => 'Scheduled',
            'published' => 'Published',
        ];
    }
}
