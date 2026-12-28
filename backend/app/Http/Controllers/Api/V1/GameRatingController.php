<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Game;
use App\Models\GameRating;
use App\Services\AchievementService;
use App\Services\Chronicle\TasteProfileService;
use App\Services\OncePerMember;
use App\Services\QuestService;
use App\Services\XpService;
use App\Support\TechplayScore;
use App\Traits\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class GameRatingController extends Controller
{
    use ApiResponse;

    /**
     * GET /games/{slug}/ratings
     * Public — returns aggregate + paginated reviews
     */
    public function index(string $slug)
    {
        // Drafts are private — excluded from both the score and the review list
        $aggregate = GameRating::where('game_slug', $slug)
            ->where('is_draft', false)
            ->selectRaw('COUNT(*) as count, AVG(rating) as average, '.
                'SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) as r5, '.
                'SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) as r4, '.
                'SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) as r3, '.
                'SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) as r2, '.
                'SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) as r1')
            ->first();

        $reviews = GameRating::where('game_slug', $slug)
            ->where('is_draft', false)
            ->whereNotNull('review')
            ->with('user:id,name,username,avatar_url')
            ->orderByDesc('created_at')
            ->paginate(10);

        return response()->json([
            'aggregate' => [
                'count' => (int) $aggregate->count,
                'average' => $aggregate->count > 0 ? round((float) $aggregate->average, 2) : null,
                'distribution' => [
                    5 => (int) $aggregate->r5,
                    4 => (int) $aggregate->r4,
                    3 => (int) $aggregate->r3,
                    2 => (int) $aggregate->r2,
                    1 => (int) $aggregate->r1,
                ],
            ],
            'techplay_score' => $this->techplayScore($slug, $aggregate),
            'reviews' => $reviews,
        ]);
    }

    /**
     * "TechPlay Score" — blends the editorial review score (articles.review_score
     * via articles.game_id, 0–10) with the community star average (1–5 → 0–10).
     * Editorial weighs 60% when both exist.
     */
    private function techplayScore(string $slug, object $aggregate): ?array
    {
        $editorial = Cache::remember("games.editorial_score.{$slug}", 600, function () use ($slug) {
            $gameId = Game::where('slug', $slug)->value('id');
            if (! $gameId) {
                return null;
            }

            $score = Article::where('game_id', $gameId)
                ->where('status', 'published')
                ->whereNotNull('review_score')
                ->orderByDesc('published_at')
                ->value('review_score');

            return $score !== null ? (float) $score : null;
        });

        $community = TechplayScore::community(
            $aggregate->average !== null ? (float) $aggregate->average : null,
            (int) $aggregate->count,
        );

        $score = TechplayScore::blend($editorial, $community);

        if ($score === null) {
            return null;
        }

        return [
            'score' => $score,
            'editorial' => $editorial,
            'community' => $community,
        ];
    }

    /**
     * GET /ratings/recent
     * Public — the newest reviews with words, across every game
     *
     * Ratings were only ever listed per game, so the reviews readers write had
     * no page of their own. Same rule as that list: what stands here already
     * stands under its game with the author's name on it.
     */
    public function recent(Request $request)
    {
        $page = GameRating::where('is_draft', false)
            ->whereNotNull('review')
            ->where('review', '<>', '')
            ->has('game')
            ->has('user')
            ->with(['user:id,name,display_name,username,avatar_url', 'game:id,slug,name,cover_url'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(min(50, max(1, (int) $request->query('limit', 20))));

        return $this->success([
            'items' => $page->getCollection()->map(fn (GameRating $r) => [
                'id' => $r->id,
                'rating' => (int) $r->rating,
                'review' => $r->review,
                'created_at' => $r->created_at?->toIso8601String(),
                'user' => [
                    'username' => $r->user->username,
                    'name' => $r->user->display_name ?: ($r->user->name ?: $r->user->username),
                    'avatar_url' => $r->user->avatar_url,
                ],
                'game' => $r->game->only(['slug', 'name', 'cover_url']),
            ])->all(),
            'pagination' => $this->paginationMeta($page),
        ]);
    }

    /**
     * GET /games/{slug}/ratings/my
     * Auth — returns current user's rating for this game
     */
    public function my(Request $request, string $slug)
    {
        $rating = GameRating::where('game_slug', $slug)
            ->where('user_id', $request->user()->id)
            ->first();

        return response()->json($rating);
    }

    /**
     * POST /games/{slug}/ratings
     * Auth — create or update rating
     */
    public function upsert(Request $request, string $slug)
    {
        $validated = $request->validate([
            'rating' => 'required|integer|min:1|max:5',
            'review' => 'nullable|string|min:10|max:1000',
            'is_draft' => 'sometimes|boolean',
        ]);

        if (! empty($validated['review'])) {
            $validated['review'] = strip_tags($validated['review']);
        }

        $validated['is_draft'] = (bool) ($validated['is_draft'] ?? false);

        // The slug came from the URL and was never checked against the
        // catalogue: a rating for a game that does not exist yet stored
        // game_id = null and waited. Once the title was imported, it arrived
        // with a community score someone had seeded months earlier.
        $gameId = Game::where('slug', $slug)->value('id');

        if (! $gameId) {
            return $this->notFound('Game not found.');
        }

        $validated['game_id'] = $gameId;

        $wasDraft = GameRating::where('user_id', $request->user()->id)
            ->where('game_slug', $slug)
            ->value('is_draft');

        $rating = GameRating::updateOrCreate(
            ['user_id' => $request->user()->id, 'game_slug' => $slug],
            $validated
        );

        // Rewards fire when a review first goes public — drafts earn nothing,
        // and publishing an existing draft still counts as the first time.
        $justPublished = ! $validated['is_draft']
            && ! empty($validated['review'])
            && ($rating->wasRecentlyCreated || $wasDraft);

        // A shelf or score change is taste news — the chronicle relearns on next read.
        app(TasteProfileService::class)->forget($request->user());

        // Once per game, for the whole payout. Quest progress in particular:
        // three draft→publish laps on one review used to move a "rate three
        // games" quest all the way to done.
        if ($justPublished && ! app(OncePerMember::class)->claim($request->user(), "game_review:{$gameId}")) {
            $justPublished = false;
        }

        if ($justPublished) {
            try {
                app(XpService::class)->awardXp($request->user(), XpService::XP_GAME_REVIEW, 'game_review');
                app(AchievementService::class)->check($request->user(), ['ratings_count']);
                // Quest progress belongs here, with the rest of the payout. It
                // used to run as the first statement of this method — before
                // validation, on every call — so saving a draft, publishing it
                // and then editing it counted as three reviews and completed a
                // 120 XP quest on a single game.
                app(QuestService::class)->progress($request->user(), 'game_rated');
            } catch (\Throwable) {
            }
        }

        return response()->json($rating, 201);
    }

    /**
     * DELETE /games/{slug}/ratings
     * Auth — remove rating
     */
    public function destroy(Request $request, string $slug)
    {
        GameRating::where('game_slug', $slug)
            ->where('user_id', $request->user()->id)
            ->delete();

        return response()->json(null, 204);
    }
}
