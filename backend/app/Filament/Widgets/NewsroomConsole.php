<?php

namespace App\Filament\Widgets;

use App\Filament\Components\Desk;
use App\Filament\Pages\ReleaseCalendar;
use App\Filament\Resources\BrokenLinkResource;
use App\Filament\Resources\CommentResource;
use App\Filament\Resources\GameResource;
use App\Filament\Resources\NewsResource;
use App\Filament\Resources\ReportResource;
use App\Filament\Resources\UserResource;
use App\Models\Article;
use App\Models\Comment;
use App\Models\Game;
use App\Models\Guide;
use App\Models\Report;
use App\Models\User;
use Croustibat\FilamentJobsMonitor\Resources\QueueMonitorResource;
use Filament\Widgets\Widget;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * The home page of the panel.
 *
 * It used to open on figures: days since the last publish, reach, the size of
 * the catalogue. All true, and none of them is what somebody came to do. So the
 * order is now the order of a working day:
 *
 *   1. On the desk: everything written and not yet published, by name, one
 *      click from its editor. It was a count in a chip that led to a list of
 *      every article, published ones included.
 *   2. Needs attention: what broke and who is waiting, and only when something
 *      has and somebody is.
 *   3. Are we still publishing: the one red plate.
 *   4. The figures, last, because they change slowest.
 *
 * The desk is read live, since a person looks at it straight after saving. The
 * rest comes from two cached payloads.
 */
class NewsroomConsole extends Widget
{
    /** What is unfinished fits on one screen; the rest is a click away. */
    private const DESK_LIMIT = 8;

    protected static ?int $sort = 1;

    protected int|string|array $columnSpan = 'full';

    protected string $view = 'filament.widgets.newsroom-console';

    public function getData(): array
    {
        $slow = Cache::remember('dash.slow.v3', 600, function () {
            $published = Article::where('status', 'published')->where('published_at', '<=', now());

            return [
                'today' => (clone $published)->whereDate('published_at', today())->count(),
                'week' => (clone $published)->where('published_at', '>=', now()->startOfWeek())->count(),
                'month' => (clone $published)->where('published_at', '>=', now()->startOfMonth())->count(),
                'last' => (clone $published)->max('published_at'),
                'series' => $this->last14Days(),

                'views' => (int) (clone $published)->sum('views'),
                'articles' => (clone $published)->count(),
                'monthViews' => (int) (clone $published)->where('published_at', '>=', now()->startOfMonth())->sum('views'),
                'bestId' => (clone $published)
                    ->where('published_at', '>=', now()->startOfMonth())
                    ->orderByDesc('views')
                    ->value('id'),

                'games' => Game::count(),
                // What the sitemap really carries. This counted every game with
                // a description and called it "search engines can see", which
                // stopped being true when Google was limited to sought games.
                'offered' => Game::forGoogle()->count(),
                'gameViews' => (int) Game::sum('views'),
                'gamesWeek' => Game::where('created_at', '>=', now()->startOfWeek())->count(),

                'users' => User::count(),
                'active' => User::where('last_seen_at', '>=', now()->subDays(7))->count(),
                'newUsers' => User::where('created_at', '>=', now()->startOfMonth())->count(),
                'weekComments' => Comment::where('created_at', '>=', now()->startOfWeek())->count(),
            ];
        });

        $last = $slow['last'] ? Carbon::parse($slow['last']) : null;
        $best = $slow['bestId'] ? Article::with('category')->find($slow['bestId']) : null;

        return [
            ...$slow,
            'desk' => $this->desk(),
            'todo' => $this->attention(),
            'lastAt' => $last,
            // copy(), because Carbon is mutable and startOfDay() would rewind
            // the instance the timestamp is printed from.
            'daysSince' => $last ? (int) $last->copy()->startOfDay()->diffInDays(now()->startOfDay()) : null,
            'peak' => max(1, ...$slow['series']),
            'best' => $best ? [
                'title' => $best->title,
                'views' => $best->views,
                'url' => Desk::editUrl($best),
            ] : null,
            'newsUrl' => NewsResource::getUrl('index'),
            'gamesUrl' => GameResource::canViewAny() ? GameResource::getUrl('index') : null,
            'usersUrl' => UserResource::canViewAny() ? UserResource::getUrl('index') : null,
        ];
    }

    /**
     * Everything unfinished. Somebody waiting for a second pair of eyes comes
     * first, then what is about to go out by itself, then drafts, newest first.
     */
    private function desk(): Collection
    {
        $rank = ['ready_for_review' => 0, 'scheduled' => 1, 'draft' => 2];
        $recent = fn ($query) => $query->whereIn('status', array_keys($rank))->latest('updated_at')->limit(30)->get();

        return $recent(Article::with(['category', 'author']))
            ->concat($recent(Guide::with('author')))
            ->sortBy([
                fn ($a, $b) => $rank[$a->status] <=> $rank[$b->status],
                fn ($a, $b) => $b->updated_at <=> $a->updated_at,
            ])
            ->take(self::DESK_LIMIT)
            ->map(fn ($piece) => [
                'title' => $piece->title ?: 'Untitled',
                'image' => $piece->featured_image_url,
                'state' => $piece->status,
                'label' => Desk::states()[$piece->status],
                'url' => Desk::editUrl($piece),
                'about' => implode(', ', array_filter([
                    Desk::of($piece)['name'] ?? null,
                    $piece->author?->display_name ?: $piece->author?->username,
                    $piece->status === 'scheduled' && $piece->published_at
                        ? 'goes live '.$piece->published_at->format('j M, H:i')
                        : 'saved '.$piece->updated_at?->diffForHumans(),
                ])),
            ])
            ->values();
    }

    /**
     * Only what is waiting, and only what this person can do something about.
     *
     * What broke comes before who is waiting: a comment in a queue is a choice
     * somebody will make, a failed job is a thing that stopped.
     *
     * @return list<array{n: int, label: string, bad: bool, url: string}>
     */
    private function attention(): array
    {
        $n = Cache::remember('dash.queues.v3', 60, fn () => [
            'failed' => DB::table('failed_jobs')->count(),
            'reports' => Report::where('status', 'pending')->count(),
            'comments' => Comment::where('status', 'pending')->count(),
            'links' => DB::table('broken_links')->where('is_fixed', false)->whereIn('status_code', [404, 410])->count(),
        ]);

        $pairs = ReleaseCalendar::canAccess() ? (int) ReleaseCalendar::getNavigationBadge() : 0;

        $rows = [
            [$n['failed'], 'failed background jobs', true, QueueMonitorResource::class],
            [$n['reports'], 'open reports', true, ReportResource::class],
            [$n['comments'], 'comments to approve', false, CommentResource::class],
            [$pairs, 'possible duplicate games', false, ReleaseCalendar::class],
            [$n['links'], 'dead links in articles', false, BrokenLinkResource::class],
        ];

        $open = [];

        foreach ($rows as [$count, $label, $bad, $screen]) {
            if ($count > 0 && $screen::canAccess()) {
                $open[] = ['n' => $count, 'label' => $label, 'bad' => $bad, 'url' => $screen::getUrl()];
            }
        }

        return $open;
    }

    /** @return list<int> one figure per day, oldest first */
    private function last14Days(): array
    {
        $rows = Article::query()
            ->where('status', 'published')
            ->whereBetween('published_at', [now()->subDays(13)->startOfDay(), now()])
            ->selectRaw('DATE(published_at) as d, COUNT(*) as c')
            ->groupBy('d')
            ->pluck('c', 'd');

        return collect(range(13, 0))
            ->map(fn ($back) => (int) ($rows[now()->subDays($back)->toDateString()] ?? 0))
            ->all();
    }
}
