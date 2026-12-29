<?php

namespace App\Services\Releases;

use App\Models\GameStoreLink;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * PlayStation: a pre-orders collection of about a hundred products, each of
 * which has to be opened to learn its date.
 *
 * Unlike Xbox, everything listed is still to come and there is little of it, so
 * all of it is opened every week rather than once. That is how a delay is
 * noticed: the listing itself says nothing about dates.
 *
 * Sony lists every edition as a product of its own. They share a title id — the
 * first two parts of the product id — and a calendar wants the game, so each
 * title becomes one entry however many ways there are to buy it.
 */
class PlaystationSync extends BlindCatalogueSync
{
    public const STORE = 'playstation';

    public function __construct(
        private PlaystationCatalog $catalog,
        QualityFilter $filter,
        TitleNormalizer $normalizer,
    ) {
        parent::__construct($filter, $normalizer);
    }

    public function store(): string
    {
        return self::STORE;
    }

    protected function allProductIds(): array
    {
        return $this->catalog->productIds();
    }

    protected function fetchDetails(array $ids, ?\Closure $progress = null): array
    {
        $out = [];
        $delay = (int) config('releases.delay_ms');

        foreach (array_values($ids) as $i => $id) {
            $row = $this->catalog->details($id);

            if ($row !== null) {
                $out[$id] = $row;
            }

            // A page each, from someone else's storefront.
            if ($delay > 0 && $i < count($ids) - 1) {
                usleep($delay * 1000);
            }

            if ($progress && ($i % 25 === 24 || $i === count($ids) - 1)) {
                $progress($i + 1);
            }
        }

        return $out;
    }

    protected function discover(Carbon $from, Carbon $to): array
    {
        $ids = $this->allProductIds();
        $this->report('listing carries '.count($ids).' products');

        $products = $this->fetchDetails($ids, fn (int $done) => $this->report("asked about {$done} of ".count($ids)));

        // One unreadable page is a product gone. Every page unreadable is Sony
        // assembling them differently, and has to be said out loud.
        if ($products === []) {
            throw new \RuntimeException('None of the '.count($ids).' PlayStation product pages could be read. Sony has probably changed how they are put together.');
        }

        $known = GameStoreLink::where('store', $this->store())
            ->whereNotNull('game_id')
            ->with(['game.storeLinks'])
            ->orderBy('id')
            ->get()
            ->groupBy(fn (GameStoreLink $link) => $this->titleId($link->store_id));

        $rows = [];
        $parked = [];

        foreach (collect($products)->groupBy(fn (array $p) => $this->titleId($p['store_id'])) as $titleId => $editions) {
            $row = $this->theGameAmong($editions);

            if ($links = $known->get($titleId)) {
                $link = $links->firstWhere('store_id', $row['store_id']) ?? $links->first();

                if (! $this->maySetTheDate($link, $row)) {
                    continue;
                }

                $rows[] = ['store_id' => $link->store_id] + $row;
            } elseif ($row['anchor']->betweenIncluded($from, $to)) {
                $rows[] = $row;
                $this->loaded[$row['store_id']] = $row;
            } else {
                $parked[] = $row;
            }
        }

        // The pages were just read again, so an old refusal costs nothing to
        // reconsider: a description written since is a reason to.
        GameStoreLink::where('store', $this->store())
            ->whereNull('game_id')
            ->whereIn('store_id', array_column($rows, 'store_id'))
            ->delete();

        $this->park($parked);

        return $rows;
    }

    /** "UP6312-PPSA32152_00-0081086881064115" is an edition of UP6312-PPSA32152_00. */
    private function titleId(string $productId): string
    {
        return implode('-', array_slice(explode('-', $productId), 0, 2));
    }

    /**
     * The game itself, out of the editions it is sold in.
     *
     * The latest date is the release: an earlier one is the head start sold
     * with a dearer edition. Of those on that date the shortest title is the
     * plain one, and the fullest description serves whichever it is written on.
     *
     * @param  Collection<int,array>  $editions
     */
    private function theGameAmong(Collection $editions): array
    {
        // Add-ons carry the title id too. Alone, one goes on to be refused.
        $games = $editions->where('type', 'game');
        $editions = $games->isNotEmpty() ? $games : $editions;

        $game = $editions
            ->sortBy(fn (array $e) => sprintf('%010d %04d', 9_999_999_999 - $e['anchor']->timestamp, mb_strlen($e['title'])))
            ->first();

        return [
            'title' => $editions->map(fn (array $e) => $this->plainTitle($e['title']))->sortBy(fn (string $t) => mb_strlen($t))->first(),
            'description' => $editions->pluck('description')->sortByDesc(fn (string $d) => mb_strlen($d))->first(),
        ] + $game;
    }

    /** The title without the edition, the platforms and the trademark signs. */
    private function plainTitle(string $title): string
    {
        $plain = str_replace(['™', '®', '©'], '', $title);
        $plain = preg_replace('/[\s:\-–—]+(digital\s+)?(standard|deluxe|premium|premium plus|ultimate)\s+(edition|version)\b.*$/iu', '', $plain);
        $plain = trim(preg_replace('/\s+PS[45](\s*(&|and|\/)\s*PS[45])?$/iu', '', $plain));

        return $plain !== '' ? $plain : $title;
    }

    /**
     * Whether Sony's date may move a game we already have.
     *
     * Not when another store carries it too: that store is read the same
     * morning, and the two would take turns. And not when the game came out
     * long ago: what is on pre-order then is an anniversary edition of it.
     */
    private function maySetTheDate(GameStoreLink $link, array $row): bool
    {
        $game = $link->game;

        if (! $game || $game->storeLinks->contains(fn (GameStoreLink $l) => $l->store !== $this->store())) {
            return false;
        }

        return ! $game->released
            || $game->released->isFuture()
            || $game->released->diffInDays($row['anchor']) <= config('releases.matching.never_merge_days');
    }

    protected function productUrl(string $id): string
    {
        return 'https://store.playstation.com/en-us/product/'.$id;
    }

    protected function platformNames(array $row, array $details): array
    {
        return $details['platforms'] ?? ['PlayStation'];
    }
}
