<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\GameRating;
use App\Models\User;
use App\Models\UserGame;
use App\Traits\ApiResponse;
use App\Traits\ProfilePrivacy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * What one member thought of the games they played.
 *
 * Ratings were only ever listed per game (GameRatingController), so a member's
 * own could be read ten at a time out of the journal, and one review had no
 * address at all: finding it meant paging through the game's list.
 */
class UserRatingController extends Controller
{
    use ApiResponse, ProfilePrivacy;

    /**
     * GET /users/{username}/ratings — every published score, newest first,
     * with or without words, and the totals they add up to.
     */
    public function index(Request $request, string $username): JsonResponse
    {
        $user = User::byUsername($username)->firstOrFail();

        if ($this->profileHidden($user)) {
            return $this->error('This profile is private.', 403);
        }

        $page = $this->published($user)
            ->with('game:id,slug,name,cover_url')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(min(100, max(10, (int) $request->query('page_size', 50))));

        // Finished and never scored. A draft is not a verdict, so it still counts as waiting.
        $waiting = fn () => UserGame::where('user_id', $user->id)
            ->where('status', 'completed')
            ->whereNotIn('game_id', $this->published($user)->whereNotNull('game_id')->select('game_id'));

        $totals = $this->published($user)
            ->selectRaw("count(*) as total, avg(rating) as average, sum(case when review is not null and review <> '' then 1 else 0 end) as with_words")
            ->toBase()
            ->first();

        return $this->success([
            'items' => $page->getCollection()->map(fn (GameRating $r) => $this->present($r))->all(),
            'pagination' => $this->paginationMeta($page),
            'summary' => [
                'count' => (int) $totals->total,
                'average' => $totals->total > 0 ? round((float) $totals->average, 2) : null,
                'with_words' => (int) $totals->with_words,
                'finished' => UserGame::where('user_id', $user->id)->where('status', 'completed')->count(),
                'waiting' => $waiting()->count(),
            ],
            'waiting' => $waiting()
                ->with('game:id,slug,name,cover_url')
                // A finish without a date goes last, not first as Postgres would have it.
                ->orderByRaw('completed_at is null')
                ->orderByDesc('completed_at')
                ->limit(6)
                ->get()
                ->filter(fn (UserGame $ug) => $ug->game !== null)
                ->map(fn (UserGame $ug) => [
                    'slug' => $ug->game->slug,
                    'name' => $ug->game->name,
                    'cover_url' => $ug->game->cover_url,
                    'completed_at' => $ug->completed_at?->toDateString(),
                ])
                ->values()
                ->all(),
        ]);
    }

    /**
     * GET /users/{username}/ratings/{slug} — one review, by its address.
     *
     * A review with words already stands under the game with its author's name
     * on it, whatever their profile says, so it is served here by the same
     * rule. A bare score is shown nowhere but on the profile, and follows the
     * profile's.
     */
    public function show(string $username, string $slug): JsonResponse
    {
        $user = User::byUsername($username)->firstOrFail();

        $rating = $this->published($user)
            // A game that was merged or renamed answers to its new slug; the
            // rating still carries the one it was written under.
            ->where(fn ($q) => $q
                ->where('game_slug', $slug)
                ->orWhereHas('game', fn ($g) => $g->where('slug', $slug)))
            ->with('game:id,slug,name,cover_url')
            ->first();

        if (! $rating) {
            return $this->notFound('Review not found.');
        }

        if (blank($rating->review) && $this->profileHidden($user)) {
            return $this->error('This profile is private.', 403);
        }

        return $this->success($this->present($rating) + [
            'user' => [
                'id' => $user->id,
                'username' => $user->username,
                'name' => $user->display_name ?: ($user->name ?: $user->username),
                'avatar_url' => $user->avatar_url,
            ],
        ]);
    }

    private function published(User $user): Builder
    {
        return GameRating::query()->where('user_id', $user->id)->where('is_draft', false);
    }

    private function present(GameRating $rating): array
    {
        return [
            'id' => $rating->id,
            'rating' => (int) $rating->rating,
            'review' => $rating->review,
            'created_at' => $rating->created_at?->toIso8601String(),
            'game' => $rating->game ? [
                'slug' => $rating->game->slug,
                'name' => $rating->game->name,
                'cover_url' => $rating->game->cover_url,
            ] : ['slug' => $rating->game_slug, 'name' => $rating->game_slug, 'cover_url' => null],
        ];
    }
}
