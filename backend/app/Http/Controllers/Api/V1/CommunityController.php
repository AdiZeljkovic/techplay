<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\LevelService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class CommunityController extends Controller
{
    use ApiResponse;

    /**
     * GET /community — how many members there are, and a few of them with a
     * library, for the wall on the homepage.
     *
     * Public profiles only: a private one is off every public page, this one
     * included.
     */
    public function index(LevelService $levels): JsonResponse
    {
        return $this->success(Cache::remember('community.v1', 600, fn () => [
            'members' => User::count(),
            'players' => User::query()
                ->with('rank:id,name')
                ->withCount('userGames as games')
                ->where('profile_visibility', 'public')
                ->where('xp', '>', 0)
                ->has('userGames')
                ->orderByDesc('xp')
                ->limit(12)
                ->get()
                ->map(fn (User $user) => [
                    'username' => $user->username,
                    'name' => $user->display_name ?? $user->username,
                    'avatar_url' => $user->avatar_url,
                    'rank_title' => $user->rank?->name,
                    'level' => $levels->forXp($user->xp),
                    'games' => (int) $user->games,
                ])
                ->all(),
        ]));
    }
}
