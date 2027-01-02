<?php

namespace App\Services\Releases;

use App\Models\Game;
use App\Models\GameStoreLink;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Folds the same game, arriving from several stores, into one entry.
 *
 * Call of Duty comes in three times — once from Steam, once from Xbox, once
 * from the eShop — and a calendar showing it three times is worse than useless,
 * because each copy also claims the game is exclusive to the one platform it
 * was found on. Merged, the entry finally tells the truth about where a game is
 * coming out.
 *
 * The bias is the same as everywhere else in this package: guess only when it
 * is safe, and ask when it is not. A pair the rules cannot settle alone is left
 * for an editor rather than fused on a hunch, because an unmerged duplicate is
 * visible and embarrassing while a wrong merge is invisible and wrong.
 */
class GameMerger
{
    /**
     * How many opening characters two titles must share before it is worth
     * scoring how alike they are. Four is enough to keep "Outcasts Reborn" and
     * "Outcast Reborn" in the same bucket while keeping the work near-linear.
     */
    private const BLOCK = 4;

    public function __construct(
        private GameMatcher $matcher,
        private TitleNormalizer $normalizer,
    ) {}

    /**
     * @return array{merged:int,review:int,separate:int}
     */
    public function run(?\Closure $progress = null): array
    {
        $tally = ['merged' => 0, 'review' => 0, 'separate' => 0];

        foreach ($this->candidates() as [$left, $right]) {
            // Both may already have been folded into something else this pass.
            $left = $left->fresh();
            $right = $right->fresh();

            if (! $left || ! $right || $left->id === $right->id) {
                continue;
            }

            $verdict = $this->matcher->verdict($this->describe($left), $this->describe($right));
            $tally[$verdict === GameMatcher::MERGE ? 'merged' : ($verdict === GameMatcher::REVIEW ? 'review' : 'separate')]++;

            if ($verdict === GameMatcher::MERGE) {
                $this->merge(...$this->order($left, $right));
            }

            if ($progress) {
                $progress($left, $right, $verdict);
            }
        }

        return $tally;
    }

    /**
     * Give already-merged entries the game's name back.
     *
     * Merging did not always choose between titles, so entries folded before
     * that rule existed kept whichever name happened to be on the older row —
     * often an edition's. Every store's own title is kept in its link payload,
     * so the plainest one can be recovered without asking anyone again.
     */
    public function retitle(): int
    {
        $fixed = 0;

        Game::query()
            ->whereNotNull('match_key')
            ->with('storeLinks')
            ->chunkById(500, function ($games) use (&$fixed) {
                foreach ($games as $game) {
                    if (in_array('name', (array) ($game->locked_fields ?? []), true)) {
                        continue;
                    }

                    $plainest = $game->storeLinks
                        ->pluck('payload.title')
                        ->push($game->name)
                        ->filter()
                        ->sortBy(fn (string $title) => mb_strlen($title))
                        ->first();

                    if ($plainest && $plainest !== $game->name) {
                        $game->forceFill(['name' => $plainest])->save();
                        $fixed++;
                    }
                }
            });

        return $fixed;
    }

    /**
     * Pairs worth asking about: games the aggregator created that carry the
     * same, or nearly the same, normalised title but come from different
     * stores.
     *
     * Two ids in one store are two products — Steam sells a game and its
     * deluxe edition as separate things — so those are never candidates.
     *
     * The pairing runs on ids, keys and store names, and only the games that
     * end up in a pair become models. This runs for the Release Calendar's
     * badge, which is drawn on every admin page; hydrating every entry with its
     * links passed Octane's 128 MB per worker once the catalogue reached ~8,400
     * entries (1 Nov 2026), and every admin page after login answered 500. The
     * models returned carry only what a verdict and the review screen read:
     * `run()` reloads each pair with `fresh()` before merging, and nothing else
     * may save them.
     *
     * @return array<int,array{0:Game,1:Game}>
     */
    public function candidates(): array
    {
        $keys = DB::table('games')
            ->whereNotNull('match_key')
            ->where('match_key', '!=', '')
            ->orderBy('id')
            ->pluck('match_key', 'id');

        $stores = [];

        foreach (DB::table('game_store_links')
            ->join('games', 'games.id', '=', 'game_store_links.game_id')
            ->whereNotNull('games.match_key')
            ->where('games.match_key', '!=', '')
            ->get(['game_store_links.game_id', 'game_store_links.store']) as $link) {
            $stores[$link->game_id][] = $link->store;
        }

        $entries = $keys->map(fn (string $key, int $id) => ['id' => $id, 'key' => $key, 'stores' => $stores[$id] ?? []]);

        $pairs = [];

        // Exact agreement first: cheap, and the overwhelming majority.
        foreach ($entries->groupBy('key') as $group) {
            foreach ($this->crossStorePairs($group) as $pair) {
                $pairs[] = $pair;
            }
        }

        // Then near misses, which is where store-specific punctuation and
        // subtitle habits show up.
        //
        // Comparing every title against every other is a square of the
        // catalogue — fine at a thousand entries and hopeless at ten — so
        // candidates are blocked by their opening characters first. Two
        // spellings of one game agree on how it starts; if they do not, no
        // similarity score was going to save them anyway.
        $threshold = (float) config('releases.matching.review_similarity');

        foreach ($entries->groupBy(fn (array $e) => mb_substr($e['key'], 0, self::BLOCK)) as $block) {
            $list = $block->values();

            for ($i = 0; $i < $list->count(); $i++) {
                for ($j = $i + 1; $j < $list->count(); $j++) {
                    [$a, $b] = [$list[$i], $list[$j]];

                    if ($a['key'] === $b['key'] || $this->sharesAStore($a, $b)) {
                        continue;
                    }

                    if ($this->matcher->similarity($a['key'], $b['key']) >= $threshold) {
                        $pairs[] = [$a['id'], $b['id']];
                    }
                }
            }
        }

        if ($pairs === []) {
            return [];
        }

        $games = Game::query()
            ->select(['id', 'name', 'match_key', 'released', 'publishers', 'cover_url', 'platforms'])
            ->with('storeLinks:id,game_id,store')
            ->findMany(array_unique(array_merge(...$pairs)))
            ->keyBy('id');

        return array_map(fn (array $pair) => [$games[$pair[0]], $games[$pair[1]]], $pairs);
    }

    /**
     * Pairs of ids within one exact-title group that come from different stores.
     *
     * @return array<int,array{0:int,1:int}>
     */
    private function crossStorePairs(Collection $group): array
    {
        $pairs = [];
        $list = $group->values();

        for ($i = 0; $i < $list->count(); $i++) {
            for ($j = $i + 1; $j < $list->count(); $j++) {
                if (! $this->sharesAStore($list[$i], $list[$j])) {
                    $pairs[] = [$list[$i]['id'], $list[$j]['id']];
                }
            }
        }

        return $pairs;
    }

    /** @param array{stores:list<string>} $a */
    private function sharesAStore(array $a, array $b): bool
    {
        return array_intersect($a['stores'], $b['stores']) !== [];
    }

    /**
     * Which of the two survives.
     *
     * The older row wins, because it is the one anything else in the database
     * may already be pointing at. Its fields do not automatically win — those
     * are chosen on merit below.
     *
     * @return array{0:Game,1:Game}
     */
    private function order(Game $a, Game $b): array
    {
        return $a->id <= $b->id ? [$a, $b] : [$b, $a];
    }

    /**
     * Fold one game into another.
     *
     * Field by field, the better of the two wins rather than the survivor by
     * default — the whole point of holding three sources is that each knows
     * something the others do not.
     */
    private function merge(Game $keep, Game $drop): void
    {
        DB::transaction(function () use ($keep, $drop) {
            $locked = (array) ($keep->locked_fields ?? []);

            $attributes = [
                'name' => $this->plainestTitle($keep, $drop),
                // The truth this whole exercise exists to tell.
                'platforms' => $this->union($keep->platforms, $drop->platforms),
                'genres' => $this->union($keep->genres, $drop->genres),
                'cover_url' => $this->bestArt($keep, $drop),
                'screenshots' => $this->longer($keep->screenshots, $drop->screenshots),
                'videos' => $this->longer($keep->videos, $drop->videos),
                'description' => $this->fullerDescription($keep, $drop),
                'developers' => $this->union($keep->developers, $drop->developers),
                'publishers' => $this->union($keep->publishers, $drop->publishers),
                'released' => $this->earliest($keep, $drop),
            ];

            // An editor's correction outranks the merge as it outranks a sync.
            foreach ($locked as $field) {
                unset($attributes[$field]);
            }

            $keep->forceFill($attributes)->save();

            GameStoreLink::where('game_id', $drop->id)->update(['game_id' => $keep->id]);
            $this->handOver($drop, $keep);

            $drop->delete();
        });
    }

    /**
     * Everything that points at the one going, pointed at the one staying.
     *
     * Deleting a game takes its rows in `user_games` and `game_list_items`
     * with it, and empties `game_id` on the articles and ratings. So until
     * 2 Jan 2027 a merge quietly took the game off every shelf it was on.
     *
     * Where somebody has both, the row at the surviving game is the one they
     * keep: each of these tables allows a person one row a game.
     */
    private function handOver(Game $drop, Game $keep): void
    {
        $once = [
            'user_games' => ['user_id'],
            'game_list_items' => ['game_list_id'],
            'game_ratings' => ['user_id'],
            'game_links' => ['service'],
            'game_studio' => ['studio_id', 'role'],
        ];

        foreach ($once as $table => $per) {
            DB::table($table)
                ->where('game_id', $drop->id)
                ->whereNotExists(function ($query) use ($table, $per, $keep) {
                    $query->selectRaw('1')->from("{$table} as own")->where('own.game_id', $keep->id);

                    foreach ($per as $column) {
                        $query->whereColumn("own.{$column}", "{$table}.{$column}");
                    }
                })
                ->update(['game_id' => $keep->id] + ($table === 'game_ratings' ? ['game_slug' => $keep->slug] : []));
        }

        foreach (['articles', 'guides', 'game_external_ids', 'steam_achievements'] as $table) {
            DB::table($table)->where('game_id', $drop->id)->update(['game_id' => $keep->id]);
        }
    }

    /** @return array{title:string,released:?string,publisher:?string} */
    private function describe(Game $game): array
    {
        return [
            'title' => $game->name,
            'released' => $game->released?->toDateString(),
            'publisher' => ($game->publishers ?? [])[0] ?? null,
        ];
    }

    /**
     * The game's name, rather than the name of an edition of it.
     *
     * Sony's pre-orders are largely Ultimate and Deluxe editions, so a merge
     * between a store's plain listing and Sony's would otherwise leave the
     * calendar announcing "NASCAR 26 Gold Edition" and "Call of Duty: Modern
     * Warfare 4 - Vault Edition". The shorter title is the game.
     *
     * Safe only because titles this far apart never merge automatically: an
     * exact match on the normalised key means the two differ by an edition
     * suffix and punctuation, nothing more. Anything looser has already gone
     * to an editor.
     */
    private function plainestTitle(Game $keep, Game $drop): string
    {
        return mb_strlen($drop->name) < mb_strlen($keep->name) ? $drop->name : $keep->name;
    }

    private function union(?array $a, ?array $b): array
    {
        return collect($a ?? [])->merge($b ?? [])->filter()->unique()->values()->all();
    }

    private function longer(?array $a, ?array $b): array
    {
        return count($a ?? []) >= count($b ?? []) ? ($a ?? []) : ($b ?? []);
    }

    /**
     * Art is chosen by store rather than by whichever sync ran last, so the
     * calendar does not change appearance for no reason.
     */
    private function bestArt(Game $keep, Game $drop): ?string
    {
        $priority = (array) config('releases.hero_priority');

        $ranked = collect([$keep, $drop])
            ->filter(fn (Game $g) => filled($g->cover_url))
            ->sortBy(function (Game $g) use ($priority) {
                $best = $g->storeLinks
                    ->map(fn (GameStoreLink $l) => array_search($l->store, $priority, true))
                    ->filter(fn ($i) => $i !== false);

                return $best->min() ?? PHP_INT_MAX;
            });

        return $ranked->first()?->cover_url ?? $keep->cover_url ?? $drop->cover_url;
    }

    /** The fuller write-up wins. */
    private function fullerDescription(Game $keep, Game $drop): ?string
    {
        return collect([$keep->description, $drop->description])
            ->filter()
            ->sortByDesc(fn (string $d) => mb_strlen($d))
            ->first();
    }

    /**
     * Stores disagree by a day or two about a simultaneous launch. The earliest
     * is the honest answer to "when can I play this".
     */
    private function earliest(Game $keep, Game $drop): ?string
    {
        $dates = collect([$keep->released, $drop->released])->filter()->sort();

        return $dates->first()?->toDateString();
    }
}
