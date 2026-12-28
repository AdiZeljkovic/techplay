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

    /**
     * GET /users/{username}/journal
     *
     * The timeline on a profile: the years behind a player and the games they
     * finished, both read from dates in the library.
     */
    public function index(string $username, Request $request, JournalService $journal): JsonResponse
    {
        $user = User::byUsername($username)->firstOrFail();

        if ($this->profileHidden($user)) {
            return $this->error('This profile is private.', 403);
        }

        // How many finishes to send. Twenty is a list; a timeline of years
        // needs them all, and asks.
        $finished = min(1000, max(20, (int) $request->integer('finished', 20)));

        return $this->success([
            'completed_timeline' => $journal->completedTimeline($user, $finished),
            'history' => $journal->history($user),
        ]);
    }
}
