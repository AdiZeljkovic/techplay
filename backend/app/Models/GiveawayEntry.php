<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class GiveawayEntry extends Model
{
    protected $fillable = [
        'giveaway_id',
        'user_id',
        'total_points',
        'referral_code',
        'referred_by',
        'referral_count',
        'streak_days',
        'last_visit_date',
        'streak_bonus_points',
        'ip_address',
        'user_agent',
    ];

    protected $casts = [
        'last_visit_date' => 'date',
    ];

    /**
     * A browser string, capped.
     *
     * The column is `text` now, so nothing here is load-bearing against a
     * crash — this is about not storing whatever a client feels like sending.
     * A user agent is unbounded input: the one that exposed the old varchar(255)
     * was an Instagram in-app browser at just over 300 characters, and there is
     * no rule saying the next one cannot be four kilobytes.
     *
     * On the model rather than at the three places in GiveawayController that
     * write it, because three copies of a limit is how two of them end up
     * being different numbers.
     */
    public function setUserAgentAttribute(?string $value): void
    {
        $this->attributes['user_agent'] = $value === null
            ? null
            : mb_substr($value, 0, 512);
    }

    protected static function boot()
    {
        parent::boot();

        static::creating(function ($entry) {
            if (empty($entry->referral_code)) {
                $entry->referral_code = strtoupper(Str::random(8));
            }
        });

        // Invalidate leaderboard cache when points change
        static::updated(function ($entry) {
            Cache::forget("giveaway:{$entry->giveaway_id}:leaderboard");
        });

        static::created(function ($entry) {
            Cache::forget("giveaway:{$entry->giveaway_id}:leaderboard");
        });
    }

    // ─────────────────────────────────────────────────────────────
    // RELATIONSHIPS
    // ─────────────────────────────────────────────────────────────

    public function giveaway(): BelongsTo
    {
        return $this->belongsTo(Giveaway::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function referrer(): BelongsTo
    {
        return $this->belongsTo(GiveawayEntry::class, 'referred_by');
    }

    public function referrals(): HasMany
    {
        return $this->hasMany(GiveawayEntry::class, 'referred_by');
    }

    public function completions(): HasMany
    {
        return $this->hasMany(GiveawayTaskCompletion::class, 'entry_id');
    }

    // ─────────────────────────────────────────────────────────────
    // HELPERS
    // ─────────────────────────────────────────────────────────────

    public function addPoints(int $points): void
    {
        $maxPoints = $this->giveaway->max_entries_per_user;
        $newTotal = min($this->total_points + $points, $maxPoints);

        $this->update(['total_points' => $newTotal]);
    }

    public function getWinChance(): float
    {
        $totalPool = $this->giveaway->getTotalEntryPool();
        if ($totalPool === 0) {
            return 0;
        }

        return round(($this->total_points / $totalPool) * 100, 2);
    }

    /**
     * What is done right now.
     *
     * A one-off task has no date on its completion; a daily one has the day it
     * was done. Yesterday's check-in counted here as well, so a daily task
     * looked finished for good after its first day and the page never offered
     * it again, although completeTask() would have taken it.
     */
    public function getCompletedTaskIds(): array
    {
        return $this->completions()
            ->where(fn ($q) => $q->whereNull('completed_date')->orWhereDate('completed_date', today()))
            ->pluck('task_id')
            ->toArray();
    }

    /**
     * The prize this entry won, by name, or null.
     *
     * A plain draw writes the winner on the giveaway; a tiered one writes them
     * on the tiers and leaves that column empty.
     */
    public function wonPrize(): ?string
    {
        if ($this->giveaway->winner_id === $this->user_id) {
            return $this->giveaway->prize_name;
        }

        $tier = GiveawayPrizeTier::where('giveaway_id', $this->giveaway_id)
            ->whereHas('winners', fn ($q) => $q->whereKey($this->user_id))
            ->first();

        return $tier ? ($tier->prize_description ?: $tier->tier_name) : null;
    }

    public function getReferralUrl(): string
    {
        return $this->giveaway->getPublicUrl().'?ref='.$this->referral_code;
    }

    // ─────────────────────────────────────────────────────────────
    // STREAK SYSTEM
    // ─────────────────────────────────────────────────────────────

    /**
     * Update daily visit streak
     * Rewards consecutive daily visits with bonus points
     */
    public function updateStreak(): array
    {
        $today = today();
        $lastVisit = $this->last_visit_date;

        // First visit
        if (! $lastVisit) {
            $this->update([
                'streak_days' => 1,
                'last_visit_date' => $today,
            ]);

            return ['streak' => 1, 'bonus' => 0, 'message' => 'Streak started!'];
        }

        // Already visited today
        if ($lastVisit->isSameDay($today)) {
            return ['streak' => $this->streak_days, 'bonus' => 0, 'message' => 'Already visited today'];
        }

        // Consecutive day
        if ($lastVisit->isYesterday()) {
            $newStreak = $this->streak_days + 1;
            $bonus = $this->calculateStreakBonus($newStreak);

            $this->update([
                'streak_days' => $newStreak,
                'last_visit_date' => $today,
                'streak_bonus_points' => $this->streak_bonus_points + $bonus,
            ]);

            if ($bonus > 0) {
                $this->addPoints($bonus);
            }

            return [
                'streak' => $newStreak,
                'bonus' => $bonus,
                'message' => $this->getStreakMessage($newStreak, $bonus),
            ];
        }

        // Streak broken
        $this->update([
            'streak_days' => 1,
            'last_visit_date' => $today,
        ]);

        return ['streak' => 1, 'bonus' => 0, 'message' => 'Streak reset. Visit daily to build it up!'];
    }

    /**
     * Calculate bonus points for streak milestones
     */
    private function calculateStreakBonus(int $streakDays): int
    {
        $milestones = [
            3 => 5,   // 3-day streak: +5 pts
            7 => 10,  // 7-day streak: +10 pts
            14 => 20, // 14-day streak: +20 pts
            30 => 50, // 30-day streak: +50 pts
        ];

        return $milestones[$streakDays] ?? 0;
    }

    /**
     * Get streak message for milestones
     */
    private function getStreakMessage(int $streakDays, int $bonus): string
    {
        if ($bonus > 0) {
            return "🔥 {$streakDays}-day streak! Bonus: +{$bonus} points!";
        }

        return "Day {$streakDays} streak!";
    }

    /**
     * Check if user can claim daily bonus
     */
    public function canClaimDailyBonus(): bool
    {
        if (! $this->last_visit_date) {
            return true;
        }

        return ! $this->last_visit_date->isToday();
    }
}
