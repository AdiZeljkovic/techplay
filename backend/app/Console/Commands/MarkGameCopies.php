<?php

namespace App\Console\Commands;

use App\Models\Article;
use App\Models\Game;
use App\Services\CacheService;
use App\Services\NginxPageCache;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Finds the game pages that repeat another one, and says which page stays.
 *
 * The August import and a store each bring the same game, and the merger pairs
 * only what two different stores brought, so `caaahr` and `caaahr-2` both
 * stood with one description. Google answers two such pages by choosing one
 * itself ("Duplicate, Google chose different canonical than user").
 *
 * Two of the pages Google is offered are one game when
 *
 *   - the description is the same word for word and one name begins with the
 *     other. The text alone is not enough: Pokémon Winds and Pokémon Waves
 *     share theirs, and people look for both;
 *   - or the name and the studio are the same, the days are within a year, and
 *     a store brought at least one of them. The name alone is not enough: there
 *     are two games called Rogue Reels this November, by two people.
 *
 * Nothing is merged or deleted. `copy_of` is worked out again from nothing on
 * every run, so a record that stops being a copy is free the next night.
 */
class MarkGameCopies extends Command
{
    protected $signature = 'games:mark-copies {--dry-run : Say what would be marked and write nothing}';

    protected $description = 'Mark the game pages that repeat another, so Google is offered one of them';

    /** A run that would turn away more than a tenth of the pages is a fault in the rule, not a finding. */
    private const MOST = 0.1;

    /** Below this many there is nothing to be careful about. */
    private const FEW = 50;

    public function handle(NginxPageCache $nginx): int
    {
        [$offered, $suspects] = $this->suspects();
        $marks = $this->tell($suspects);

        if (count($marks) > self::FEW && count($marks) > $offered * self::MOST) {
            $this->error(count($marks)." of {$offered} pages would be turned away. Nothing was written.");

            return self::FAILURE;
        }

        $slugs = $suspects->pluck('slug', 'id');

        if ($this->option('dry-run')) {
            foreach ($marks as $id => $keeper) {
                $this->line("  {$slugs[$id]}  →  {$slugs[$keeper]}");
            }
            $this->line(count($marks)." of {$offered} pages repeat another.");

            return self::SUCCESS;
        }

        $before = DB::table('games')->whereNotNull('copy_of')->get(['id', 'slug', 'copy_of'])->keyBy('id');
        $freed = $before->reject(fn ($row, $id) => isset($marks[$id]));
        $new = array_filter($marks, fn (int $keeper, int $id) => (int) ($before[$id]->copy_of ?? 0) !== $keeper, ARRAY_FILTER_USE_BOTH);

        /*
         * The query builder, not the model: `updated_at` is what the sitemap
         * gives as the day a page changed, and the page did not change.
         */
        DB::transaction(function () use ($freed, $new) {
            DB::table('games')->whereIn('id', $freed->keys())->update(['copy_of' => null]);
            foreach ($new as $id => $keeper) {
                DB::table('games')->where('id', $id)->update(['copy_of' => $keeper]);
            }
        });

        // The observer is not asked either, so the two copies of the page it clears are cleared here.
        foreach ($freed->pluck('slug')->merge($slugs->only(array_keys($new))) as $slug) {
            Cache::forget(CacheService::gameShowKey($slug));
            $nginx->forgetGame($slug);
        }

        $this->line(count($marks)." of {$offered} pages repeat another: ".count($new)." newly marked, {$freed->count()} freed.");

        return self::SUCCESS;
    }

    /**
     * How many pages Google is offered, and those that share a text or a name
     * with another, the one to keep first.
     *
     * @return array{0: int, 1: Collection<int, object>}
     */
    private function suspects(): array
    {
        $offered = 0;
        $sharing = [];

        Game::googleCandidates()->toBase()->select('id', 'name', 'description')->chunkById(5000, function (Collection $games) use (&$offered, &$sharing) {
            $offered += $games->count();
            foreach ($games as $game) {
                $sharing['t'.md5(self::text($game->description))][] = $game->id;
                $sharing['n'.self::squash($game->name)][] = $game->id;
            }
        });

        $ids = collect($sharing)->filter(fn (array $ids) => count($ids) > 1)->flatten()->unique();
        $wrote = Article::where('status', 'published')->whereIn('game_id', $ids)->pluck('game_id')->flip();

        $games = Game::whereIn('id', $ids)
            ->get(['id', 'slug', 'name', 'description', 'released', 'developers', 'match_key', 'popularity', 'ratings_count'])
            ->map(fn (Game $game) => (object) [
                'id' => $game->id,
                'slug' => $game->slug,
                'name' => self::squash($game->name),
                'text' => md5(self::text($game->description)),
                'day' => $game->released,
                'studios' => array_filter(array_map(self::squash(...), $game->developers ?? [])),
                'store' => $game->match_key !== null,
                // The one we wrote about; the game before its prologue or edition; the import, which people have
                // voted on, before the store's; then the better known.
                'rank' => [isset($wrote[$game->id]) ? 0 : 1, mb_strlen(self::squash($game->name)), $game->match_key === null ? 0 : 1, -(int) $game->popularity, -(int) $game->ratings_count, $game->id],
            ])
            ->sortBy('rank')
            ->values();

        return [$offered, $games];
    }

    /**
     * id => the id of the page that stays.
     *
     * Best first, and each is held only against pages already kept, so the page
     * a copy points at is never itself a copy.
     *
     * @param  Collection<int, object>  $games
     * @return array<int, int>
     */
    private function tell(Collection $games): array
    {
        $kept = [];
        $marks = [];

        foreach ($games as $game) {
            $near = ($kept['t'.$game->text] ?? []) + ($kept['n'.$game->name] ?? []);
            $twin = collect($near)->first(fn (object $other) => self::same($other, $game));

            if ($twin) {
                $marks[$game->id] = $twin->id;
            } else {
                $kept['t'.$game->text][$game->id] = $kept['n'.$game->name][$game->id] = $game;
            }
        }

        return $marks;
    }

    private static function same(object $a, object $b): bool
    {
        if ($a->text === $b->text && $a->name !== '' && $b->name !== ''
            && (str_starts_with($a->name, $b->name) || str_starts_with($b->name, $a->name))) {
            return true;
        }

        return $a->name !== '' && $a->name === $b->name
            && ($a->store || $b->store)
            && array_intersect($a->studios, $b->studios) !== []
            && $a->day && $b->day && abs($a->day->diffInDays($b->day)) <= 366;
    }

    private static function text(?string $text): string
    {
        return mb_strtolower(trim((string) $text));
    }

    /** Letters and digits only: "Star Wars: Galactic Racer™" and "STAR WARS Galactic Racer" are one name. */
    private static function squash(?string $name): string
    {
        return (string) preg_replace('/[^\p{L}\p{N}]+/u', '', str_replace('&', 'and', Str::lower((string) $name)));
    }
}
