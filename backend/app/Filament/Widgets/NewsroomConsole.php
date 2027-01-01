<?php

namespace App\Filament\Widgets;

use App\Filament\Components\Desk;
use App\Filament\Components\Readers;
use App\Filament\Resources\BrokenLinkResource;
use App\Filament\Resources\CommentResource;
use App\Filament\Resources\ReportResource;
use App\Models\Article;
use App\Models\Comment;
use App\Models\Game;
use App\Models\Guide;
use App\Models\Report;
use App\Services\Releases\CalendarVisibility;
use Croustibat\FilamentJobsMonitor\Resources\QueueMonitorResource;
use Filament\Widgets\Widget;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * The home page of the panel: what a newsroom needs before it starts writing.
 *
 *   1. On the desk: everything written and not yet published, by name, one
 *      click from its editor.
 *   2. What went out, and how it did.
 *   3. Are we still publishing: the one red plate.
 *   4. Needs attention: only when something broke or somebody is waiting.
 *   5. Coming out: the big releases of the next six weeks, and whether we
 *      have written a word about them.
 *   6. Most read: what people opened this month, robots left out.
 *
 * It also carried totals: all views ever, the size of the catalogue, members.
 * They were true and nobody did anything differently for knowing them, so they
 * went (owner, January 2027). A figure earns a place here by changing what
 * somebody does next.
 *
 * The desk is read live, since a person looks at it straight after saving. The
 * rest comes from two cached payloads.
 */
class NewsroomConsole extends Widget
{
    /** What is unfinished fits on one screen; the rest is a click away. */
    private const DESK_LIMIT = 8;

    /** What Notability gives a game sold in a single place: 40 + 20 + 15 + 10. */
    private const ONE_STORE_AT_BEST = 85;

    protected static ?int $sort = 1;

    protected int|string|array $columnSpan = 'full';

    protected string $view = 'filament.widgets.newsroom-console';

    public function getData(): array
    {
        $slow = Cache::remember('dash.slow.v5', 600, function () {
            $published = Article::where('status', 'published')->where('published_at', '<=', now());

            return [
                'today' => (clone $published)->whereDate('published_at', today())->count(),
                // Rolling, not since Monday or the first: on 1 January a
                // month that had just turned said the newsroom did nothing.
                'week' => (clone $published)->where('published_at', '>=', now()->subDays(7))->count(),
                'month' => (clone $published)->where('published_at', '>=', now()->subDays(30))->count(),
                'last' => (clone $published)->max('published_at'),
                'series' => $this->last14Days(),
                'read' => Readers::top()->all(),
                'soon' => $this->comingOut(),
            ];
        });

        $last = $slow['last'] ? Carbon::parse($slow['last']) : null;
        $desk = $this->desk();

        return [
            ...$slow,
            'desk' => $desk->take(self::DESK_LIMIT),
            'deskMore' => max(0, $desk->count() - self::DESK_LIMIT),
            'todo' => $this->attention(),
            'lastAt' => $last,
            // copy(), because Carbon is mutable and startOfDay() would rewind
            // the instance the timestamp is printed from.
            'daysSince' => $last ? (int) $last->copy()->startOfDay()->diffInDays(now()->startOfDay()) : null,
            'peak' => max(1, ...$slow['series']),
            'calendarUrl' => config('app.site_url').'/calendar',
        ];
    }

    /**
     * The biggest releases of the next six weeks, in the order they arrive.
     *
     * The same rules and the same score as the public calendar, so the desk and
     * the readers look at one list, cut where one store's best score ends
     * (Notability): past that line a game is on several, with a publisher
     * behind it, and the small PC uploads stay out. "Written" is a published piece tied to the
     * game or naming it in the headline; fewer than half of our articles carry
     * the tie, and calling a covered game untouched would send somebody to
     * write it twice.
     *
     * @return list<array{name: string, url: string, day: string, written: bool}>
     */
    private function comingOut(): array
    {
        $games = app(CalendarVisibility::class)
            ->apply(Game::query()->whereNotNull('match_key')->whereNull('copy_of'))
            ->whereBetween('released', [today()->toDateString(), today()->addDays(42)->toDateString()])
            // A game known only to the month sits on its last day; that is not a date.
            ->where(fn ($q) => $q->whereNull('release_precision')->orWhere('release_precision', 'day'))
            ->where('hype_score', '>', self::ONE_STORE_AT_BEST)
            ->orderByDesc('hype_score')
            ->orderBy('released')
            ->limit(8)
            ->get(['id', 'slug', 'name', 'released']);

        return $games
            ->sortBy('released')
            ->map(fn (Game $game) => [
                'name' => $game->name,
                'url' => config('app.site_url').'/games/'.$game->slug,
                'day' => $game->released->format('j M'),
                'written' => Article::where('status', 'published')
                    ->where(fn ($q) => $q
                        ->where('game_id', $game->id)
                        ->orWhereRaw('lower(title) like ?', ['%'.addcslashes(mb_strtolower($game->name), '%_\\').'%']))
                    ->exists(),
            ])
            ->values()
            ->all();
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

        $rows = [
            [$n['failed'], 'failed background jobs', true, QueueMonitorResource::class],
            [$n['reports'], 'open reports', true, ReportResource::class],
            [$n['comments'], 'comments to approve', false, CommentResource::class],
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
