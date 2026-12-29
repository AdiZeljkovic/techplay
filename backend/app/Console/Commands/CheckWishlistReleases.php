<?php

namespace App\Console\Commands;

use App\Models\Game;
use App\Models\UserGame;
use App\Notifications\WishlistGameReleasingNotification;
use App\Notifications\WishlistGameReleasingSoonNotification;
use Illuminate\Console\Command;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Log;

/**
 * Release day, and three days before it, for everybody waiting for a game:
 * on the wishlist, or with the bell on a release card switched on.
 *
 * The bell had a job of its own until 30 Dec 2026. Switching it on also puts
 * the game on the wishlist, so whoever used it heard the same news twice.
 */
class CheckWishlistReleases extends Command
{
    protected $signature = 'wishlist:check-releases';

    protected $description = 'Notify users when a game they wait for releases today or in 3 days';

    public function handle(): void
    {
        $this->notifyForDate(now()->toDateString(), 0);
        $this->notifyForDate(now()->addDays(3)->toDateString(), 3);
    }

    private function notifyForDate(string $date, int $daysAway): void
    {
        // Only dates that name a day. "Some time in 2026" is stored as 31
        // December, and 1,486 games would have been announced as out that day.
        $games = Game::whereDate('released', $date)
            ->where(fn ($q) => $q->whereNull('release_precision')->orWhere('release_precision', 'day'))
            ->pluck('id');

        if ($games->isEmpty()) {
            return;
        }

        $entries = UserGame::whereIn('game_id', $games)
            ->where(fn ($q) => $q->where('status', 'wishlist')->orWhere('notify_on_release', true))
            ->with(['user', 'game'])
            ->get();

        $type = $daysAway === 0 ? 'wishlist_releasing' : 'wishlist_releasing_soon';
        $notified = 0;

        foreach ($entries as $entry) {
            if (! $entry->user || ! $entry->game) {
                continue;
            }

            $alreadySent = DatabaseNotification::where('notifiable_type', 'App\\Models\\User')
                ->where('notifiable_id', $entry->user->id)
                ->whereJsonContains('data->type', $type)
                ->whereJsonContains('data->game_slug', $entry->game->slug)
                ->where('created_at', '>=', now()->subDays(5))
                ->exists();

            if (! $alreadySent) {
                try {
                    $entry->user->notify($daysAway === 0
                        ? new WishlistGameReleasingNotification($entry->game)
                        : new WishlistGameReleasingSoonNotification($entry->game, $daysAway));
                    $notified++;
                } catch (\Throwable $e) {
                    Log::warning('Release notice failed', ['user_id' => $entry->user->id, 'game_id' => $entry->game->id, 'error' => $e->getMessage()]);

                    continue;
                }
            }

            // The bell is something still to happen, not a setting.
            if ($daysAway === 0 && $entry->notify_on_release) {
                $entry->update(['notify_on_release' => false]);
            }
        }

        $label = $daysAway === 0 ? 'today' : "in {$daysAway} days";
        $this->info("[{$label}] Notified {$notified} user(s) for ".$games->count()." game(s) releasing {$label}.");
    }
}
