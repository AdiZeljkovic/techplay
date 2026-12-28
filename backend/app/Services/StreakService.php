<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;

class StreakService
{
    public function __construct(
        protected QuestService $questService,
    ) {}

    /**
     * Claim the daily streak reward. Idempotent — safe to call multiple times per day.
     * Returns the result array or null if already claimed today.
     */
    public function claim(User $user): ?array
    {
        return DB::transaction(function () use ($user) {
            $fresh = User::whereKey($user->id)->lockForUpdate()->first();

            // Already claimed today
            if ($fresh->last_daily_claim && $fresh->last_daily_claim->isToday()) {
                return null;
            }

            // Streak broken if last claim was more than 1 day ago
            $yesterday = now()->subDay()->startOfDay();
            $streakBroken = ! $fresh->last_daily_claim
                || $fresh->last_daily_claim->startOfDay()->lt($yesterday);

            $streak = $streakBroken ? 1 : $fresh->daily_streak + 1;

            $fresh->daily_streak = $streak;
            $fresh->last_daily_claim = now();
            // Total distinct active days — scored separately from the unbroken
            // streak, so breaking a streak never costs accumulated days.
            $fresh->active_days_count = (int) ($fresh->active_days_count ?? 0) + 1;
            $fresh->save();

            $user->daily_streak = $streak;
            $user->last_daily_claim = $fresh->last_daily_claim;
            $user->active_days_count = $fresh->active_days_count;

            // The claim itself pays nothing: the daily check-in quest does.
            $this->questService->progress($fresh, 'streak_days', 1);
            $this->questService->progress($fresh, 'daily_login', 1);

            // Streak and active-day trophies had no trigger before this
            try {
                app(AchievementService::class)->check($fresh, ['daily_streak', 'active_days']);
            } catch (\Throwable) {
            }

            return [
                'streak' => $streak,
                'streak_broken' => $streakBroken && $fresh->daily_streak === 1,
            ];
        });
    }

    /**
     * What the widget is allowed to say.
     *
     * This used to read `daily_streak` straight off the row, which is only the
     * count as of the last claim — nothing lowers it when a day is missed,
     * because `claim()` does that on the way past. So a streak that died four
     * days ago still announced itself as seven days long and still promised
     * the seven-day reward, right up until the claim that quietly reset it to
     * one and paid the first-day rate. The number was wrong and the promise
     * was wrong, and the only honest moment was the one after you pressed it.
     *
     * Aliveness is the same rule `claim()` applies: a streak survives while
     * its last claim was today or yesterday, in the reader's timezone.
     */
    public function info(User $user): array
    {
        $last = $user->last_daily_claim;
        $claimedToday = $last !== null && $last->isToday();

        // copy(): startOfDay() mutates, and this instance is also what reports
        // `last_claim` below.
        $alive = $last !== null
            && $last->copy()->startOfDay()->gte(now()->subDay()->startOfDay());

        $streak = $alive ? (int) ($user->daily_streak ?? 0) : 0;

        return [
            'streak' => $streak,
            'claimed_today' => $claimedToday,
            'last_claim' => $last?->toIso8601String(),
            // Alive, unclaimed, and gone at local midnight — the one state
            // worth saying out loud, and the reason somebody comes back.
            'at_risk' => $alive && ! $claimedToday,
        ];
    }
}
