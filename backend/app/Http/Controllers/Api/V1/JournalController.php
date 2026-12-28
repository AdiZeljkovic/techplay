<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\JournalService;
use App\Traits\ApiResponse;
use App\Traits\ProfilePrivacy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JournalController extends Controller
{
    use ApiResponse, ProfilePrivacy;

    /** Clip hosts we can render. Anything else is refused rather than embedded blind. */
    private const CLIP_HOSTS = [
        'youtube.com' => 'youtube', 'youtu.be' => 'youtube',
        'twitch.tv' => 'twitch', 'clips.twitch.tv' => 'twitch',
        'streamable.com' => 'streamable',
        'medal.tv' => 'medal',
    ];

    /** A journal is a personal record, not a photo host. */
    private const MAX_MOMENTS_PER_SESSION = 4;

    /**
     * GET /users/{username}/journal
     *
     * The whole journal for one player: sessions, the derived calendar and
     * totals, the completed timeline and their published reviews.
     */
    public function index(string $username, Request $request, JournalService $journal): JsonResponse
    {
        $user = User::byUsername($username)->firstOrFail();

        if ($this->profileHidden($user)) {
            return $this->error('This profile is private.', 403);
        }

        $isOwner = $this->viewer()?->id === $user->id;

        // Clamped and applied in SQL. This used to load a user's entire
        // session history with every moment eager-loaded, then slice in PHP —
        // on a public route with an unbounded `limit`.
        $limit = min(100, max(1, (int) $request->integer('limit', 40) ?: 40));

        $sessions = PlaySession::where('user_id', $user->id)
            ->when(! $isOwner, fn ($q) => $q->where('is_private', false))
            ->with(['game:id,slug,name,cover_url', 'moments'])
            ->orderByDesc('played_on')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();

        // How many finishes to send. Twenty is a list; a timeline of years
        // needs them all, and asks.
        $finished = min(1000, max(20, (int) $request->integer('finished', 20)));

        $visible = $sessions;

        return $this->success([
            'sessions' => $visible->map(fn (PlaySession $s) => $this->presentSession($s, $isOwner))->all(),
            'total_sessions' => $sessions->count(),
            // Aggregates read the whole history, not just the page on screen.
            'summary' => $journal->summary($user, $sessions),
            'calendar' => $journal->calendar($sessions),
            'per_game' => $journal->perGame($sessions),
            'completed_timeline' => $journal->completedTimeline($user, $finished),
            // The years behind them, from dates rather than from logged
            // sessions — so a reader who imported a library and never wrote a
            // diary entry still has a history to look at.
            'history' => $journal->history($user),
            'reviews' => $journal->reviews($user),
            'moods' => PlaySession::MOODS,
            'is_owner' => $isOwner,
        ]);
    }

    /* ── helpers ──────────────────────────────────────────────────────── */
}
