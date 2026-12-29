<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\StreakService;
use App\Services\XpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * `/daily`: the same claim as on the site, made from Discord.
 *
 * The bot secret is checked by `discord.bot` on the route group.
 */
class DiscordDailyController extends Controller
{
    private const BASE_XP = 50;

    private const STREAK_STEP = 5;

    private const STREAK_MAX = 50;

    /**
     * It is one claim a day wherever it is made, so there is one place that
     * makes it. This used to write the streak columns itself: the claim on the
     * site then answered "already claimed", while the daily check-in quest,
     * the active days and the streak trophies never heard about it. Claiming
     * from Discord quietly cost the member all three.
     *
     * The XP goes through XpService so the rank moves with it. Outside the
     * daily cap, like a quest: it can be had once a day and no more.
     */
    public function claim(Request $request, StreakService $streaks, XpService $xp): JsonResponse
    {
        $discordId = $request->input('discord_id');

        if (! $discordId) {
            return response()->json(['message' => 'Discord ID required'], 400);
        }

        $user = User::where('discord_id', $discordId)->first();

        if (! $user) {
            return response()->json(['message' => 'User not linked'], 404);
        }

        $claim = $streaks->claim($user);

        if ($claim === null) {
            return response()->json([
                'already_claimed' => true,
                // Until midnight, rounded up. It used to answer with the hours
                // of today already gone, so at nine in the evening it said 21.
                'hours_left' => max(1, (int) ceil(now()->diffInMinutes(now()->endOfDay(), true) / 60)),
            ], 429);
        }

        $bonus = min($claim['streak'] * self::STREAK_STEP, self::STREAK_MAX);
        $paid = self::BASE_XP + $bonus;

        $user->refresh();
        $xp->awardXp($user, $paid, 'discord_daily', false);

        return response()->json([
            'already_claimed' => false,
            'xp_awarded' => $paid,
            'streak' => $claim['streak'],
            'streak_bonus' => $bonus,
            'total_xp' => (int) $user->fresh()->xp,
        ]);
    }
}
