<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AchievementService;
use App\Services\XpService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class DiscordAdminController extends Controller
{
    public function __construct(
        protected AchievementService $achievements,
        protected XpService $xp,
    ) {}

    /**
     * Admin: Give XP to a user.
     */
    public function giveXp(Request $request)
    {
        if (! $this->verifyBotToken($request)) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $discordId = $request->input('discord_id');
        $amount = (int) $request->input('amount');

        if (! $discordId || $amount <= 0) {
            return response()->json(['message' => 'Invalid data'], 400);
        }

        $user = User::where('discord_id', $discordId)->first();

        if (! $user) {
            return response()->json(['message' => 'User not linked'], 404);
        }

        $user->increment('xp', $amount);
        $user->refresh();
        $this->xp->refreshRank($user);

        // Check achievements
        $this->achievements->checkXpAchievements($user);

        Log::info('Admin XP Give', [
            'user' => $user->username,
            'amount' => $amount,
            'new_total' => $user->xp,
        ]);

        return response()->json([
            'message' => 'XP granted',
            'new_xp' => $user->xp,
        ]);
    }

    /**
     * Admin: Remove XP from a user.
     */
    public function removeXp(Request $request)
    {
        if (! $this->verifyBotToken($request)) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $discordId = $request->input('discord_id');
        $amount = (int) $request->input('amount');

        if (! $discordId || $amount <= 0) {
            return response()->json(['message' => 'Invalid data'], 400);
        }

        $user = User::where('discord_id', $discordId)->first();

        if (! $user) {
            return response()->json(['message' => 'User not linked'], 404);
        }

        // Don't go below 0
        $actualRemoval = min($amount, $user->xp);
        $user->decrement('xp', $actualRemoval);
        $user->refresh();
        $this->xp->refreshRank($user);

        Log::info('Admin XP Remove', [
            'user' => $user->username,
            'amount' => $actualRemoval,
            'new_total' => $user->xp,
        ]);

        return response()->json([
            'message' => 'XP removed',
            'new_xp' => $user->xp,
        ]);
    }

    private function verifyBotToken(Request $request): bool
    {
        $botSecret = config('services.discord.bot_secret');

        return $botSecret && hash_equals($botSecret, (string) $request->header('X-Discord-Bot-Token'));
    }
}
