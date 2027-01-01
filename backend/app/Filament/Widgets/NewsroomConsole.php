<?php

namespace App\Filament\Widgets;

use App\Filament\Components\Desk;
use App\Models\Article;
use App\Services\Readers;
use Filament\Notifications\Notification;
use Filament\Widgets\Widget;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use Livewire\Attributes\On;

/**
 * The home page of the panel: the site as the newsroom runs it.
 *
 *   1. On the homepage: the five stories a reader meets first, and a way to
 *      take one down. Nothing in the panel showed this, and in January 2027 two
 *      of the five had been there since October and November.
 *   2. The four sections: how long each has been quiet against its own habit,
 *      what it put out, how much it was read, and a button to start the next.
 *   3. What went out, with its readers, and a pin that puts it on the homepage.
 *   4. What was read most.
 *
 * Unfinished drafts, coming games, readers' comments and dead links were tried
 * here and taken out by the owner. Each has its own screen in the menu, and the
 * ones that wait for somebody carry a count there.
 */
class NewsroomConsole extends Widget
{
    /** As many as the front page shows (HomeController). */
    private const FRONT = 5;

    /** Enough to stand as tall as the ten stories beside it. */
    private const READ = 10;

    protected static ?int $sort = 1;

    protected int|string|array $columnSpan = 'full';

    protected string $view = 'filament.widgets.newsroom-console';

    public function getData(): array
    {
        return [
            'front' => $this->front(),
            'desks' => $this->desks(),
            'read' => $this->mostRead(),
            'siteUrl' => config('app.site_url'),
        ];
    }

    /** Take a story off the homepage; the next pinned one moves up. */
    public function unpin(int $id): void
    {
        $piece = Article::with('category')->findOrFail($id);

        Gate::authorize('update', $piece);

        // Through the model: the observer is what tells the site.
        $piece->update(['is_featured_in_hero' => false]);

        Notification::make()->title('Taken off the homepage')->body($piece->title)->success()->send();

        $this->dispatch('homepage-changed');
    }

    /** The list below pins a story; this component only has to draw again. */
    #[On('homepage-changed')]
    public function refresh(): void {}

    /** The same query the front page runs, so the two cannot disagree. */
    private function front(): Collection
    {
        $pieces = Article::query()
            ->select(['id', 'title', 'slug', 'status', 'category_id', 'author_id', 'featured_image_url', 'published_at'])
            ->with('category:id,type,name')
            ->where('is_featured_in_hero', true)
            ->where('status', 'published')
            ->where('published_at', '<=', now())
            ->latest('published_at')
            ->limit(self::FRONT)
            ->get();

        $readers = Readers::of($pieces);

        return $pieces->toBase()->map(fn (Article $piece) => [
            'id' => $piece->id,
            'title' => $piece->title,
            'image' => $piece->featured_image_url,
            'url' => Desk::editUrl($piece) ?? Desk::siteUrl($piece),
            'readers' => $readers[Readers::path($piece)] ?? 0,
            'since' => $piece->published_at->diffForHumans(),
            // A month at the top is a long time for a news site.
            'old' => $piece->published_at->lt(now()->subDays(30)),
            'mine' => Gate::allows('update', $piece),
        ]);
    }

    private function desks(): array
    {
        $pulses = [
            'news' => ['News', NewsPulse::class],
            'reviews' => ['Reviews', ReviewsPulse::class],
            'tech' => ['Hardware', TechPulse::class],
            'guides' => ['Guides', GuidesPulse::class],
        ];

        $reads = Cache::remember('dash.reads.v1', 600, fn () => collect(Readers::PATHS)->map(fn ($path) => Readers::section($path))->all());

        return collect(Desk::all())
            ->filter(fn (array $desk) => $desk['resource']::canViewAny())
            ->map(function (array $desk, string $type) use ($pulses, $reads) {
                [$name, $widget] = $pulses[$type];
                $pulse = (new $widget)->getPulse();

                return [
                    'name' => $name,
                    'lead' => $pulse['lead'],
                    'note' => $pulse['note'],
                    'out' => $pulse['figures'][0]['value'],
                    'reads' => $reads[$type],
                    'list' => $desk['resource']::getUrl('index'),
                    'create' => $desk['resource']::canCreate() ? $desk['resource']::getUrl('create') : null,
                ];
            })
            ->all();
    }

    private function mostRead(): array
    {
        return Cache::remember('dash.read.v2', 600, fn () => Readers::top(limit: self::READ)
            ->map(fn (array $row) => [
                'title' => $row['piece']->title,
                'image' => $row['piece']->featured_image_url,
                'url' => Desk::siteUrl($row['piece']),
                'readers' => $row['readers'],
            ])
            ->all());
    }
}
