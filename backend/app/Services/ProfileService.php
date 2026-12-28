<?php

namespace App\Services;

use App\Models\Friendship;
use App\Models\Game;
use App\Models\Presence;
use App\Models\User;
use App\Models\UserGame;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * What a profile says about its library, computed from the collection.
 */
class ProfileService
{
    /**
     * Counts per status + favorites + total. Single grouped query.
     *
     * @return array{games_count:int,playing_count:int,played_count:int,backlog_count:int,completed_count:int,wishlist_count:int,dropped_count:int,favorites_count:int}
     */
    public function collectionCounts(User $user): array
    {
        $byStatus = UserGame::where('user_id', $user->id)
            ->select('status', DB::raw('count(*) as c'))
            ->groupBy('status')
            ->pluck('c', 'status');

        $favorites = UserGame::where('user_id', $user->id)->where('is_favorite', true)->count();

        return [
            'games_count' => (int) $byStatus->sum(),
            // Replays count as playing. Somebody on their second lap of
            // Bloodborne is playing Bloodborne, and a "Playing" tile that
            // excluded them would be describing the status rather than them.
            'playing_count' => (int) (($byStatus['playing'] ?? 0) + ($byStatus['replaying'] ?? 0)),
            'replaying_count' => (int) ($byStatus['replaying'] ?? 0),
            // Played once, not playing now, and never claimed to be finished.
            'played_count' => (int) ($byStatus['played'] ?? 0),
            'backlog_count' => (int) ($byStatus['backlog'] ?? 0),
            'completed_count' => (int) ($byStatus['completed'] ?? 0),
            'wishlist_count' => (int) ($byStatus['wishlist'] ?? 0),
            'dropped_count' => (int) ($byStatus['dropped'] ?? 0),
            'favorites_count' => (int) $favorites,
        ];
    }

    /** Total hours across the collection — the hero's "Hours Played" tile. */
    public function hoursPlayed(User $user): int
    {
        return (int) UserGame::where('user_id', $user->id)->sum('hours_played');
    }

    /**
     * What the shelf is worth, at full price.
     *
     * Full rather than today's price on purpose: a collection should not be
     * worth sixty dollars less because four of its games happen to be on sale
     * this week, and worth it again on Monday. `on_sale_cents` carries the
     * discounted total beside it, so the page can say what is cheap today
     * without the headline number moving.
     *
     * `unpriced` is reported rather than swallowed. The catalogue holds
     * free-to-play games and games the store has since withdrawn — GTA V is
     * both delisted on Steam and on people's shelves — and a total that counts
     * those as zero without saying how many there were is a total that
     * understates itself quietly. Wishlisted games are left out entirely: you
     * do not own them.
     *
     * @return array{full_cents:int,on_sale_cents:int,priced:int,unpriced:int,currency:string}
     */
    public function shelfWorth(User $user): array
    {
        $row = DB::table('user_games as ug')
            ->leftJoin('game_prices as p', 'p.game_id', '=', 'ug.game_id')
            ->where('ug.user_id', $user->id)
            ->where('ug.status', '!=', 'wishlist')
            ->selectRaw("
                coalesce(sum(p.full_cents) filter (where p.status in ('priced','free')), 0) as full_cents,
                coalesce(sum(coalesce(p.final_cents, p.full_cents)) filter (where p.status in ('priced','free')), 0) as sale_cents,
                count(*) filter (where p.status in ('priced','free')) as priced,
                count(*) filter (where p.id is null or p.status = 'unavailable') as unpriced
            ")
            ->first();

        return [
            'full_cents' => (int) ($row->full_cents ?? 0),
            'on_sale_cents' => (int) ($row->sale_cents ?? 0),
            'priced' => (int) ($row->priced ?? 0),
            'unpriced' => (int) ($row->unpriced ?? 0),
            'currency' => 'USD',
        ];
    }

    /** Ids of everyone this user has an accepted friendship with. */
    public function friendIds(User $user): array
    {
        return Friendship::where('status', 'accepted')
            ->where(fn ($q) => $q->where('sender_id', $user->id)->orWhere('receiver_id', $user->id))
            ->get(['sender_id', 'receiver_id'])
            ->map(fn ($f) => (int) ($f->sender_id === $user->id ? $f->receiver_id : $f->sender_id))
            ->all();
    }

    /**
     * The viewer's relationship to $target, from the viewer's point of view.
     *
     * @return 'self'|'none'|'incoming'|'pending'|'accepted'
     */
    public function friendStatus(User $target, ?User $viewer): string
    {
        if (! $viewer) {
            return 'none';
        }

        if ($viewer->id === $target->id) {
            return 'self';
        }

        $row = Friendship::where(fn ($q) => $q
            ->where(fn ($p) => $p->where('sender_id', $viewer->id)->where('receiver_id', $target->id))
            ->orWhere(fn ($p) => $p->where('sender_id', $target->id)->where('receiver_id', $viewer->id))
        )->first(['sender_id', 'status']);

        if (! $row) {
            return 'none';
        }

        if ($row->status === 'accepted') {
            return 'accepted';
        }

        // A request they sent me is actionable ("Accept"); one I sent is not.
        return (int) $row->sender_id === (int) $viewer->id ? 'pending' : 'incoming';
    }

    /**
     * May $viewer see $target's aggregates? Owner always; public profiles
     * always; private profiles only for accepted friends.
     */
    public function canViewProfile(User $target, ?User $viewer): bool
    {
        if (! $target->hasPrivateProfile()) {
            return true;
        }

        if (! $viewer) {
            return false;
        }

        return $viewer->id === $target->id || $this->friendStatus($target, $viewer) === 'accepted';
    }

    /**
     * The "Playing Now" rail — in-progress games with progress %.
     */
    /**
     * What to show under "Continue playing".
     *
     * The shelf alone was not it. `status = 'playing'` is a state somebody set
     * once and rarely returns to correct — it sat four days stale on the
     * account that surfaced this, listing two games while a third was running
     * at that moment and Steam was reporting it by name.
     *
     * So the live presence leads, when there is one and the catalogue can say
     * which game it is. It is not written into the library: presence is a fact
     * about right now, and quietly moving titles between shelves — or adding
     * one the member does not own, which is this very case — is not a thing to
     * do behind their back.
     *
     * A game already on the shelf is not listed twice; it is promoted to the
     * front and marked live.
     */
    public function playingNow(User $user, int $limit = 6): array
    {
        $shelf = $this->shelfPlaying($user, $limit);

        $presence = Presence::where('user_id', $user->id)
            ->where('is_active', true)
            ->whereNotNull('game_id')
            ->first();

        if (! $presence) {
            return $shelf;
        }

        $live = null;
        $rest = [];

        foreach ($shelf as $row) {
            if ($row['slug'] === $presence->game_slug) {
                $live = ['live' => true] + $row;
            } else {
                $rest[] = ['live' => false] + $row;
            }
        }

        if ($live === null) {
            $game = Game::find($presence->game_id);

            if (! $game) {
                return $shelf;
            }

            $live = [
                'live' => true,
                'slug' => $game->slug,
                'name' => $game->name,
                'cover_url' => $game->cover_url,
                'platforms' => $game->platforms ?? [],
                // Not on the shelf, so there is nothing measured to report.
                'progress' => null,
                'hours_played' => null,
                'playtime_source' => null,
            ];
        }

        return array_slice(array_merge([$live], $rest), 0, $limit);
    }

    /** The shelf itself — everything the member marked as playing, replays included. */
    private function shelfPlaying(User $user, int $limit): array
    {
        return UserGame::where('user_id', $user->id)
            ->whereIn('status', UserGame::ACTIVE)
            ->with(['game:id,slug,name,cover_url,platforms'])
            ->orderByRaw('COALESCE(last_played_at, updated_at) DESC')
            ->limit($limit)
            ->get()
            ->map(fn (UserGame $ug) => [
                'slug' => $ug->game?->slug,
                'name' => $ug->game?->name,
                'cover_url' => $ug->game?->cover_url,
                'platforms' => $ug->game?->platforms ?? [],
                'progress' => $ug->progress,
                'hours_played' => $ug->hours_played,
                // null when nothing measured it — the UI says "not tracked"
                // instead of showing a zero as if it were data
                'playtime_source' => $ug->playtime_source,
            ])
            ->filter(fn ($g) => $g['slug'] !== null)
            ->values()
            ->all();
    }

    /**
     * The player card — how serious this person is, in four numbers.
     *
     * A visitor arrives asking one question the counters never answered: is
     * this a shelf somebody filled once, or years of playing? Hours, the span
     * they cover, the one game that took the largest share of them, and what
     * the platforms certified. The status counts already on the page say what
     * is owned; none of them says what was *played*.
     *
     * Aggregates only. The same figures exist on the Gamer DNA tab, but that
     * page loads the whole shelf to derive them — 191 rows with their games —
     * and this ships on every public profile view, so it asks the database for
     * sums instead of rows. Years come back as timestamps and are formatted in
     * PHP: `extract(year from ...)` is Postgres-only and the suite is SQLite.
     *
     * @return array{hours:int,games_played:int,span:?array{from:int,to:int},deepest:?array,achievements:?array}
     */
    public function playerCard(User $user): array
    {
        $play = UserGame::where('user_id', $user->id)
            ->where('playtime_minutes', '>', 0)
            ->selectRaw('coalesce(sum(playtime_minutes), 0) as minutes, count(*) as games')
            ->first();

        $minutes = (int) ($play->minutes ?? 0);

        $span = UserGame::where('user_id', $user->id)
            ->whereNotNull('last_played_at')
            ->selectRaw('min(last_played_at) as first_at, max(last_played_at) as last_at')
            ->first();

        $deepest = $minutes === 0 ? null : UserGame::where('user_id', $user->id)
            ->where('playtime_minutes', '>', 0)
            ->with(['game:id,slug,name,cover_url'])
            ->orderByDesc('playtime_minutes')
            ->first();

        // Steam is the only source that certifies anything today; PSN and Xbox
        // land in the same table when they arrive, so the key is neutral.
        $ach = DB::table('steam_achievements')
            ->where('user_id', $user->id)
            ->selectRaw('count(*) as total_count, sum(case when achieved then 1 else 0 end) as earned_count')
            ->first();

        $total = (int) ($ach->total_count ?? 0);
        $earned = (int) ($ach->earned_count ?? 0);

        return [
            'hours' => (int) round($minutes / 60),
            'games_played' => (int) ($play->games ?? 0),
            'span' => $span?->first_at ? [
                'from' => (int) Carbon::parse($span->first_at)->format('Y'),
                'to' => (int) Carbon::parse($span->last_at)->format('Y'),
            ] : null,
            'deepest' => $deepest?->game ? [
                'slug' => $deepest->game->slug,
                'name' => $deepest->game->name,
                'cover_url' => $deepest->game->cover_url,
                'hours' => (int) round((int) $deepest->playtime_minutes / 60),
                // What share of a whole shelf's hours one game took.
                'share' => (int) round((int) $deepest->playtime_minutes / $minutes * 100),
            ] : null,
            // Null rather than zeroes: nobody has connected a platform, which
            // is a different statement from having earned nothing.
            'achievements' => $total === 0 ? null : [
                'total' => $total,
                'earned' => $earned,
                'rate' => (int) round($earned / $total * 100),
            ],
        ];
    }
}
