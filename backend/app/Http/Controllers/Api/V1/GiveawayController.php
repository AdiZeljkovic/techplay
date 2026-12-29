<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Giveaway;
use App\Models\GiveawayEntry;
use App\Models\GiveawayTask;
use App\Models\GiveawayTaskCompletion;
use App\Services\ImageDimensionService;
use App\Support\UploadUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GiveawayController extends Controller
{
    /**
     * List all public giveaways with filters (public)
     */
    public function index(Request $request): JsonResponse
    {
        $query = Giveaway::query()
            ->where('is_public', true)
            ->with(['winner:id,username,avatar_url'])
            ->withCount('entries');

        // Filter by status
        $status = $request->input('status'); // 'active', 'ended', 'all'
        if ($status === 'active') {
            $query->active();
        } elseif ($status === 'ended') {
            // Grouped. Ungrouped, the OR escaped the is_public check above it —
            // SQL reads it as (is_public AND status='ended') OR (ends_at < NOW()),
            // so every draw an editor had not published yet appeared in the
            // public list the moment its end date passed.
            $query->where(fn ($q) => $q->where('status', 'ended')->orWhere('ends_at', '<', now()));
        }

        // The page offers these with counts beside them, so the list has to
        // be able to answer them rather than look like it can.
        foreach (['platform', 'prize_type', 'region', 'entry_type'] as $facet) {
            $query->when($request->filled($facet), fn ($q) => $q->where($facet, $request->input($facet)));
        }

        // Order by: active first, then by end date
        $query->orderByRaw("
            CASE
                WHEN status = 'active' AND starts_at <= NOW() AND ends_at >= NOW() THEN 0
                WHEN status = 'ended' OR ends_at < NOW() THEN 2
                ELSE 1
            END
        ")->orderByDesc('ends_at');

        $giveaways = $query->paginate(12);

        return response()->json([
            'data' => $giveaways->map(fn ($giveaway) => [
                'id' => $giveaway->id,
                'title' => $giveaway->title,
                'slug' => $giveaway->slug,
                // A card shows two lines. The whole body was half of this
                // response, and none of it was read here.
                'description' => $giveaway->description
                    ? Str::limit(strip_tags($giveaway->description), 180)
                    : null,
                'featured_image' => $giveaway->featured_image
                    ? UploadUrl::of($giveaway->featured_image)
                    : null,

                'prize' => [
                    'name' => $giveaway->prize_name,
                    'value' => $giveaway->prize_value,
                    'image' => $giveaway->prize_image
                        ? UploadUrl::of($giveaway->prize_image)
                        : null,
                ],

                'timing' => [
                    'starts_at' => $giveaway->starts_at?->toISOString(),
                    'ends_at' => $giveaway->ends_at?->toISOString(),
                    'is_active' => $giveaway->isActive(),
                    'has_ended' => $giveaway->hasEnded(),
                    'time_remaining' => $giveaway->getTimeRemaining(),
                ],

                'stats' => [
                    'total_entries' => $giveaway->entries_count,
                    // Null until an editor sets a target; the page draws no
                    // progress bar without one rather than inventing a scale.
                    'entry_goal' => $giveaway->entry_goal,
                ],

                'platform' => $giveaway->platform,
                'prize_type' => $giveaway->prize_type,
                'region' => $giveaway->region,
                'entry_type' => $giveaway->entry_type,

                'drawn' => $giveaway->winner_announced_at !== null,
                'winner' => $giveaway->winner ? [
                    'id' => $giveaway->winner->id,
                    'username' => $giveaway->winner->username,
                    'avatar' => $giveaway->winner->avatar_url,
                ] : null,

                'status' => $giveaway->status,
            ]),
            'meta' => [
                'current_page' => $giveaways->currentPage(),
                'last_page' => $giveaways->lastPage(),
                'per_page' => $giveaways->perPage(),
                'total' => $giveaways->total(),
            ],
        ]);
    }

    /**
     * Get giveaway details by slug (public)
     */
    public function show(string $slug): JsonResponse
    {
        $giveaway = Giveaway::where('slug', $slug)
            ->where('is_public', true)
            ->with([
                'tasks' => fn ($q) => $q->orderBy('sort_order'),
                'prizeTiers' => fn ($q) => $q->orderBy('sort_order'),
                'prizeTiers.winners:id,username,avatar_url',
            ])
            ->firstOrFail();

        return response()->json([
            'data' => [
                'id' => $giveaway->id,
                'title' => $giveaway->title,
                'slug' => $giveaway->slug,
                'description' => $giveaway->description,
                'rules' => $giveaway->rules,
                'featured_image' => $giveaway->featured_image
                    ? UploadUrl::of($giveaway->featured_image)
                    : null,

                /*
                 * The banner's real pixel size, so the page can give it a box
                 * of exactly its own shape.
                 *
                 * Without it the hero was a fixed height with object-cover,
                 * which crops — and it crops from the top and bottom, which is
                 * precisely where a designed banner puts its lettering. The
                 * live GTA 6 art is 2542x639 and the word GIVEAWAY was being
                 * cut in half.
                 */
                'featured_image_size' => $this->measureBanner($giveaway),

                /*
                 * Platform, prize type, region and entry type — filled in on
                 * every giveaway, offered as filters on the hub, and until now
                 * never once shown on the page the reader actually lands on.
                 * "Worldwide" and "Members only" are the two facts most likely
                 * to decide whether somebody bothers entering at all.
                 */
                'facts' => $giveaway->describedAs(),

                'prize' => [
                    'name' => $giveaway->prize_name,
                    'value' => $giveaway->prize_value,
                    'image' => $giveaway->prize_image
                        ? UploadUrl::of($giveaway->prize_image)
                        : null,
                ],

                'timing' => [
                    'starts_at' => $giveaway->starts_at?->toISOString(),
                    'ends_at' => $giveaway->ends_at?->toISOString(),
                    'is_active' => $giveaway->isActive(),
                    'has_ended' => $giveaway->hasEnded(),
                    'time_remaining' => $giveaway->getTimeRemaining(),
                ],

                'stats' => [
                    'total_entries' => $giveaway->getEntryCount(),
                    'total_points_pool' => $giveaway->getTotalEntryPool(),
                    'entry_goal' => $giveaway->entry_goal,
                ],

                // The most points one person can hold in this draw.
                'max_points' => $giveaway->max_entries_per_user,

                // The raw values, as index() sends them; `facts` above is the
                // same four already put into words.
                'platform' => $giveaway->platform,
                'prize_type' => $giveaway->prize_type,
                'region' => $giveaway->region,
                'entry_type' => $giveaway->entry_type,

                'tasks' => $giveaway->tasks->map(fn ($task) => [
                    'id' => $task->id,
                    'type' => $task->type,
                    'title' => $task->title,
                    'description' => $task->description,
                    'points' => $task->points,
                    'url' => $task->url,
                    'icon' => $task->getIcon(),
                    'is_required' => $task->is_required,
                    'is_repeatable' => $task->is_repeatable,
                ]),

                'prize_tiers' => $giveaway->prizeTiers->map(fn ($tier) => [
                    'id' => $tier->id,
                    'tier_name' => $tier->tier_name,
                    'prize_description' => $tier->prize_description,
                    'winner_count' => $tier->winner_count,
                    'min_points' => $tier->min_points,
                    'winners' => $tier->winners->map(fn ($winner) => [
                        'username' => $winner->username,
                        'avatar' => $winner->avatar_url,
                    ]),
                ]),

                // A tiered draw leaves `winner` empty, so that alone cannot
                // tell a finished one from one still waiting to be drawn.
                'drawn' => $giveaway->winner_announced_at !== null,

                'winner' => $giveaway->winner ? [
                    'id' => $giveaway->winner->id,
                    'username' => $giveaway->winner->username,
                    'avatar' => $giveaway->winner->avatar_url,
                ] : null,

                'status' => $giveaway->status,
            ],
        ]);
    }

    /** Has this address used up its entries in this giveaway? */
    private function networkIsFull(Request $request, Giveaway $giveaway): bool
    {
        return GiveawayEntry::where('giveaway_id', $giveaway->id)
            ->where('ip_address', $request->ip())
            ->count() >= config('giveaway.security.max_entries_per_ip', 5);
    }

    /**
     * Enter the giveaway (authenticated)
     */
    public function enter(Request $request, string $slug): JsonResponse
    {
        $giveaway = Giveaway::where('slug', $slug)
            ->where('is_public', true)
            ->firstOrFail();

        if (! $giveaway->isActive()) {
            return response()->json([
                'message' => 'This giveaway is not currently active.',
            ], 422);
        }

        if ($this->networkIsFull($request, $giveaway)) {
            return response()->json([
                'message' => 'Maximum entries from this network have been reached.',
            ], 429);
        }

        $user = $request->user();

        // Check for existing entry
        $entry = GiveawayEntry::firstOrCreate(
            [
                'giveaway_id' => $giveaway->id,
                'user_id' => $user->id,
            ],
            [
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]
        );

        // Handle referral if provided
        $referralCode = $request->input('referral_code');
        if ($referralCode && ! $entry->referred_by) {
            $referrer = GiveawayEntry::where('giveaway_id', $giveaway->id)
                ->where('referral_code', $referralCode)
                ->where('user_id', '!=', $user->id)
                ->first();

            if ($referrer) {
                $entry->update(['referred_by' => $referrer->id]);

                // Award referral bonus to referrer
                $referralTask = $giveaway->tasks()->where('type', 'referral')->first();
                if ($referralTask) {
                    $referrer->increment('referral_count');
                    $referrer->addPoints($referralTask->points);
                }
            }
        }

        // A row just created knows only what it was given; the zeros are the
        // database's, and without this a new entry answered null points.
        return response()->json([
            'data' => $this->formatEntry($entry->refresh()),
            'message' => 'Successfully entered the giveaway!',
        ]);
    }

    /**
     * The banner's pixel size, measured once and remembered.
     *
     * getimagesize only reads the file header, but this endpoint is hit on
     * every page load and the answer changes only when an editor uploads a new
     * banner — so it is cached against the stored path, which changes with it.
     *
     * @return array{width:int,height:int}|null
     */
    private function measureBanner(Giveaway $giveaway): ?array
    {
        if (! $giveaway->featured_image) {
            return null;
        }

        $size = Cache::remember(
            'giveaway.banner-size.'.md5($giveaway->featured_image),
            now()->addDay(),
            fn () => app(ImageDimensionService::class)->measure($giveaway->featured_image),
        );

        return $size ? ['width' => $size[0], 'height' => $size[1]] : null;
    }

    /**
     * Get user's entry status (authenticated)
     */
    public function myEntry(Request $request, string $slug): JsonResponse
    {
        $giveaway = Giveaway::where('slug', $slug)->where('is_public', true)->firstOrFail();
        $user = $request->user();

        $entry = GiveawayEntry::where('giveaway_id', $giveaway->id)
            ->where('user_id', $user->id)
            ->with('completions')
            ->first();

        if (! $entry) {
            return response()->json([
                'data' => null,
                'message' => 'You have not entered this giveaway yet.',
            ]);
        }

        return response()->json([
            'data' => $this->formatEntry($entry),
        ]);
    }

    /**
     * Complete a task (authenticated)
     */
    public function completeTask(Request $request, string $slug, int $taskId): JsonResponse
    {
        $giveaway = Giveaway::where('slug', $slug)->where('is_public', true)->firstOrFail();
        $user = $request->user();

        if (! $giveaway->isActive()) {
            return response()->json([
                'message' => 'This giveaway is not currently active.',
            ], 422);
        }

        // The network limit holds here too: this makes the entry when there is
        // none, and used to be the way around it.
        if ($this->networkIsFull($request, $giveaway)
            && ! GiveawayEntry::where('giveaway_id', $giveaway->id)->where('user_id', $user->id)->exists()) {
            return response()->json(['message' => 'Maximum entries from this network have been reached.'], 429);
        }

        // Get or create entry
        $entry = GiveawayEntry::firstOrCreate(
            [
                'giveaway_id' => $giveaway->id,
                'user_id' => $user->id,
            ],
            [
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]
        );

        // Find task
        $task = GiveawayTask::where('giveaway_id', $giveaway->id)
            ->where('id', $taskId)
            ->firstOrFail();

        // Check if already completed
        if (! $task->canBeCompletedBy($entry)) {
            return response()->json([
                'message' => 'You have already completed this task.',
            ], 422);
        }

        /*
         * A referral task is not something you can report yourself.
         *
         * Its points are paid in enter(), once per person who actually arrives
         * on your link and joins — that is the whole mechanism. But the task is
         * also a row in the task list like any other, and every other row is
         * self-reported by the click alone, so pressing this one handed over its
         * points for nothing and did it before a single friend was invited.
         *
         * The frontend now keeps this row out of the clickable list and gives
         * the invite its own panel. This is the half that matters, because the
         * endpoint is reachable without the page.
         */
        if ($task->type === 'referral') {
            return response()->json([
                'message' => 'This one is earned by inviting people, not by clicking. Share your invite link and the points arrive as they join.',
            ], 422);
        }

        // Mark as completed (with race condition protection)
        DB::transaction(function () use ($entry, $task) {
            // Lock the entry first. The unique index is
            // (entry_id, task_id, completed_date), and a one-off task stores
            // NULL there — Postgres treats NULLs as distinct, so the index does
            // not stop a second insert and two rapid clicks both counted as a
            // first completion. The lock also makes addPoints below safe: it is
            // a read-modify-write, so concurrent completions could otherwise
            // lose one of the awards.
            $entry = GiveawayEntry::whereKey($entry->id)->lockForUpdate()->first();

            // Use firstOrCreate to prevent duplicate completions on rapid clicks
            $completion = GiveawayTaskCompletion::firstOrCreate(
                [
                    'entry_id' => $entry->id,
                    'task_id' => $task->id,
                    'completed_date' => $task->is_repeatable ? today() : null,
                ],
                [
                    'completed_at' => now(),
                ]
            );

            // Only add points if this was newly created (not already completed)
            if ($completion->wasRecentlyCreated) {
                $entry->addPoints($task->points);
            }
        });

        // Refresh entry
        $entry->refresh();

        return response()->json([
            'data' => $this->formatEntry($entry),
            'message' => "Task completed! +{$task->points} points",
        ]);
    }

    /**
     * Get leaderboard for a giveaway (cached for performance)
     *
     * PERFORMANCE: Cached for 60 seconds to reduce database load
     * Frontend fetches every 30s, so 50% of requests hit cache
     */
    public function leaderboard(string $slug): JsonResponse
    {
        $giveaway = Giveaway::where('slug', $slug)->where('is_public', true)->firstOrFail();

        $cacheKey = "giveaway:{$giveaway->id}:leaderboard";
        $cacheTtl = config('giveaway.cache.leaderboard_ttl', 60);

        $leaders = Cache::remember($cacheKey, $cacheTtl, function () use ($giveaway) {
            return $giveaway->entries()
                ->with('user:id,username,avatar_url')
                ->orderByDesc('total_points')
                ->limit(10)
                ->get()
                ->map(fn ($entry, $index) => [
                    'rank' => $index + 1,
                    'username' => $entry->user->username,
                    'avatar' => $entry->user->avatar_url,
                    'points' => $entry->total_points,
                ]);
        });

        return response()->json([
            'data' => $leaders,
        ]);
    }

    /**
     * Claim daily visit bonus (authenticated)
     */
    public function claimDailyBonus(Request $request, string $slug): JsonResponse
    {
        $giveaway = Giveaway::where('slug', $slug)->where('is_public', true)->firstOrFail();
        $user = $request->user();

        if (! $giveaway->isActive()) {
            return response()->json([
                'message' => 'This giveaway is not currently active.',
            ], 422);
        }

        // The network limit holds here too: this makes the entry when there is
        // none, and used to be the way around it.
        if ($this->networkIsFull($request, $giveaway)
            && ! GiveawayEntry::where('giveaway_id', $giveaway->id)->where('user_id', $user->id)->exists()) {
            return response()->json(['message' => 'Maximum entries from this network have been reached.'], 429);
        }

        // Get or create entry
        $entry = GiveawayEntry::firstOrCreate(
            [
                'giveaway_id' => $giveaway->id,
                'user_id' => $user->id,
            ],
            [
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]
        );

        // Update streak under a lock. The "already visited today" guard is a
        // read followed by a write, so two clicks landing together both saw
        // yesterday's date and both advanced the streak and its bonus.
        $result = DB::transaction(function () use ($entry) {
            $locked = GiveawayEntry::whereKey($entry->id)->lockForUpdate()->first();

            return $locked->updateStreak();
        });

        return response()->json([
            'data' => $this->formatEntry($entry->fresh()),
            'streak' => $result,
        ]);
    }

    /**
     * Format entry for response
     */
    private function formatEntry(GiveawayEntry $entry): array
    {
        $entry->loadMissing(['completions', 'giveaway']);

        return [
            'id' => $entry->id,
            'total_points' => $entry->total_points,
            'referral_code' => $entry->referral_code,
            'referral_url' => $entry->getReferralUrl(),
            'referral_count' => $entry->referral_count,
            'win_chance' => $entry->getWinChance(),
            'completed_task_ids' => $entry->getCompletedTaskIds(),
            'streak_days' => $entry->streak_days,
            'last_visit_date' => $entry->last_visit_date?->toDateString(),
            'can_claim_daily_bonus' => $entry->canClaimDailyBonus(),
            'won_prize' => $entry->wonPrize(),
            'created_at' => $entry->created_at->toISOString(),
        ];
    }
}
