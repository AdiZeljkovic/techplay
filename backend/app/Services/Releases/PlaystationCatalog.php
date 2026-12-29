<?php

namespace App\Services\Releases;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;

/**
 * Reads the PlayStation store.
 *
 * The most fragile source in this package, and the only one without an API meant
 * for anybody else. It is read in two steps.
 *
 * The list of what is coming is the storefront's own request for it. Until
 * December 2026 the list was in the page and we read it there; now the page
 * arrives empty and the browser asks Sony's GraphQL endpoint, which answers
 * only queries it already knows, named by their hash. So we send the same one.
 *
 * The dates come from the product pages, which the server still fills in. Each
 * carries its record as JSON
 * — the same JSON the browser would use — inside __NEXT_DATA__, and we read
 * that rather than the rendered markup. A redesign of how the page looks does
 * not touch it. A change to how the page is assembled would, which is why
 * PlayStation is the store most likely to need attention, and why an editor can
 * always correct a release by hand.
 */
class PlaystationCatalog
{
    use TalksToStores;

    private const SITE = 'https://store.playstation.com';

    private const LISTING = 'https://web.np.playstation.com/api/graphql/v1/op';

    /**
     * Sony's "Pre-orders" collection — everything announced with a date.
     *
     * Found by sweeping the store's own landing pages for category links and
     * reading each one's title, which is the only reliable way to know what a
     * collection actually is. Worth doing again if this ever empties: Sony
     * publishes several collections with near-identical names, and an earlier
     * guess at this constant turned out to be "All PS4 Games" — the back
     * catalogue, containing nothing unreleased at all.
     */
    private const CATEGORY = '3bf499d7-7acf-4931-97dd-2667494ee2c9';

    /**
     * The storefront's own "categoryGridRetrieve" query, by its hash.
     *
     * It changes only when Sony rewrites that query. The endpoint then answers
     * PersistedQueryNotFound, which productIds() reports; the new hash is in
     * the address the store's category page calls, under "sha256Hash".
     */
    private const LISTING_QUERY = '4ce7d410a4db2c8b635a48c1dcec375906ff63b19dadd87e073f8fd0c0481d35';

    private const PER_PAGE = 100;

    /** Pre-orders run to about a hundred; this only bounds a listing gone wrong. */
    private const MAX_PAGES = 10;

    /**
     * Every product in the pre-orders collection that is not out yet.
     *
     * @return array<int,string>
     *
     * @throws TransientFailure
     */
    public function productIds(): array
    {
        $ids = [];

        for ($page = 0; $page < self::MAX_PAGES; $page++) {
            $grid = $this->listing($page * self::PER_PAGE);

            foreach ($grid['products'] ?? [] as $product) {
                $ids[$product['id']] = true;
            }

            if ($grid['pageInfo']['isLast'] ?? true) {
                break;
            }
        }

        // Sony always has something on pre-order. Nothing at all means the
        // collection moved, and an empty answer would otherwise look like a
        // quiet week for as long as nobody checks.
        if ($ids === []) {
            throw new \RuntimeException('PlayStation lists nothing on pre-order in category '.self::CATEGORY.' — Sony has probably moved the collection.');
        }

        Log::info('playstation listing read', ['products' => count($ids)]);

        return array_map(strval(...), array_keys($ids));
    }

    /**
     * One product's record.
     *
     * Returns null when the page carries no product — a listing that has been
     * pulled, or a page shape we no longer recognise.
     *
     * @throws TransientFailure
     */
    public function details(string $id): ?array
    {
        try {
            $response = $this->http(30)->get(self::SITE.'/en-us/product/'.$id);
        } catch (ConnectionException $e) {
            throw new TransientFailure('playstation unreachable: '.$e->getMessage());
        }

        if ($response->status() === 404) {
            return null;
        }

        if (! $response->successful()) {
            throw new TransientFailure('playstation answered '.$response->status());
        }

        $cache = $this->cacheIn($response->body());

        return $cache === [] ? null : $this->present($id, $cache);
    }

    /**
     * One page of the collection, limited to what is still to come.
     *
     * @return array<string,mixed>
     */
    private function listing(int $offset): array
    {
        try {
            $response = $this->http(30)
                ->withHeaders(['Content-Type' => 'application/json', 'x-psn-store-locale-override' => 'en-US'])
                ->get(self::LISTING, [
                    'operationName' => 'categoryGridRetrieve',
                    'variables' => json_encode([
                        'id' => self::CATEGORY,
                        'pageArgs' => ['size' => self::PER_PAGE, 'offset' => $offset],
                        'sortBy' => ['name' => 'productReleaseDate', 'isAscending' => true],
                        'filterBy' => ['productReleaseDate:future_release_date'],
                        'facetOptions' => [],
                    ]),
                    'extensions' => json_encode(['persistedQuery' => ['version' => 1, 'sha256Hash' => self::LISTING_QUERY]]),
                ]);
        } catch (ConnectionException $e) {
            throw new TransientFailure('playstation unreachable: '.$e->getMessage());
        }

        $grid = $response->json('data.categoryGridRetrieve');

        if (! is_array($grid)) {
            throw new TransientFailure('playstation listing answered '.$response->status().': '
                .($response->json('errors.0.message') ?? 'no listing in the answer'));
        }

        $this->assertOnlyUpcoming($grid);

        return $grid;
    }

    /**
     * Refuse a listing that is not limited to what is still to come.
     *
     * This exists because the alternative already happened: a category id that
     * looked right returned 1,440 products with perfectly plausible dates, and
     * an hour went on downloading games that had come out the previous year. A
     * filter Sony no longer knows is ignored rather than refused, so the answer
     * is held against Sony's own count of unreleased products in it.
     *
     * @param  array<string,mixed>  $grid
     */
    private function assertOnlyUpcoming(array $grid): void
    {
        $upcoming = collect($grid['facetOptions'] ?? [])
            ->firstWhere('name', 'productReleaseDate')['values'] ?? [];
        $upcoming = (int) (collect($upcoming)->firstWhere('key', 'future_release_date')['count'] ?? 0);
        $listed = (int) ($grid['pageInfo']['totalCount'] ?? 0);

        if ($listed > $upcoming) {
            throw new \RuntimeException(sprintf(
                'PlayStation category %s lists %d products of which only %d are still to come. Sony has moved the collection or dropped the date filter.',
                self::CATEGORY,
                $listed,
                $upcoming,
            ));
        }
    }

    /**
     * The store's own data, pulled out of the page it rendered.
     *
     * The page assembles itself from fragments, each carrying a slice of an
     * Apollo cache as embedded JSON. Reading every fragment and merging them is
     * both simpler than guessing which one holds what and more forgiving of
     * Sony moving things between them.
     *
     * @return array<string,array>
     */
    private function cacheIn(string $html): array
    {
        if (! preg_match('/id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s', $html, $m)) {
            return [];
        }

        $next = json_decode($m[1], true);
        $merged = [];

        foreach (($next['props']['pageProps']['batarangs'] ?? []) as $fragment) {
            if (! preg_match_all('#<script[^>]*type="application/json"[^>]*>(.*?)</script>#s', (string) ($fragment['text'] ?? ''), $islands)) {
                continue;
            }

            foreach ($islands[1] as $island) {
                $decoded = json_decode(html_entity_decode($island), true);

                foreach (($decoded['cache'] ?? []) as $key => $record) {
                    // Fragments carry overlapping slices of the same records,
                    // and most of them are thin: the one that renders the buy
                    // button knows a product's name and nothing else. Union
                    // rather than replace, or whichever fragment happens to
                    // come last silently erases the release date.
                    $merged[$key] = is_array($record) && is_array($merged[$key] ?? null)
                        ? $merged[$key] + $record
                        : ($merged[$key] ?? $record);
                }
            }
        }

        return $merged;
    }

    /** @param  array<string,array>  $cache */
    private function present(string $id, array $cache): ?array
    {
        $product = $cache['Product:'.$id] ?? collect($cache)
            ->first(fn ($record) => is_array($record) && isset($record['releaseDate'], $record['name']));

        if (! is_array($product) || blank($product['releaseDate'] ?? null) || blank($product['name'] ?? null)) {
            return null;
        }

        $media = $this->mediaIn($cache);
        $screenshots = $media->where('role', 'SCREENSHOT')->pluck('url')->unique()->values()->all();

        return [
            'store_id' => $id,
            'title' => trim((string) $product['name']),
            'anchor' => Carbon::parse($product['releaseDate'])->startOfDay(),
            'precision' => 'day',
            'url' => self::SITE.'/en-us/product/'.$id,

            'type' => $this->kind($product),

            'description' => $this->description($product),
            'hero' => $this->hero($media),
            'publisher' => $product['publisherName'] ?? null,
            'developer' => null,
            'genres' => [],
            'platforms' => $this->platforms((array) ($product['platforms'] ?? [])),
            'metacritic' => null,

            'screenshots' => count($screenshots),
            'screenshot_urls' => $screenshots,
            'has_trailer' => false,
            'trailer_urls' => [],

            // Sony does not list adult products on the storefront at all.
            'adult' => false,
        ];
    }

    /**
     * Every image in the payload, wherever Sony has put it.
     *
     * Art does not sit beside the product: it hangs off the concept the product
     * belongs to, nested two levels down. Gathering it by shape rather than by
     * path means the images survive Sony moving them, which is worth doing for
     * the one source here that has no API to be stable about.
     *
     * @param  array<string,mixed>  $cache
     * @return Collection<int,array>
     */
    private function mediaIn(array $cache): Collection
    {
        $found = [];

        $walk = function ($node) use (&$walk, &$found) {
            if (! is_array($node)) {
                return;
            }

            if (isset($node['role'], $node['url']) && is_string($node['url'])) {
                $found[$node['url']] = ['role' => $node['role'], 'url' => $node['url']];

                return;
            }

            foreach ($node as $child) {
                $walk($child);
            }
        };

        $walk($cache);

        return collect(array_values($found));
    }

    /**
     * Whether Sony is describing a game or something bought alongside one.
     *
     * The pre-orders collection is largely Ultimate and Deluxe editions, which
     * are not FULL_GAME but are still games — the same game with extras, and
     * the title normaliser strips the edition suffix so they fold into the
     * plain version from another store. What has to stay out is add-ons,
     * season passes and currency.
     */
    private function kind(array $product): string
    {
        $classification = mb_strtoupper((string) ($product['storeDisplayClassification'] ?? 'UNKNOWN'));

        $isGame = ($product['topCategory'] ?? '') === 'GAME'
            && in_array($classification, config('releases.playstation_kinds', []), true);

        return $isGame ? 'game' : mb_strtolower($classification);
    }

    /** Sony files several kinds of copy together; the legal one is not it. */
    private function description(array $product): string
    {
        return trim((string) collect($product['descriptions'] ?? [])
            ->reject(fn ($d) => ($d['type'] ?? '') === 'LEGAL')
            ->pluck('value')
            ->map(fn ($v) => strip_tags((string) $v))
            ->filter()
            ->first());
    }

    /** The wide banner, which is the shape a calendar card wants. */
    private function hero(Collection $media): ?string
    {
        foreach (['SIXTEEN_BY_NINE_BANNER', 'MASTER', 'GAMEHUB_COVER_ART', 'BACKGROUND'] as $role) {
            $url = $media->where('role', $role)->pluck('url')->first();

            if ($url) {
                return $url;
            }
        }

        return $media->pluck('url')->first();
    }

    /** @param  array<int,string>  $platforms */
    private function platforms(array $platforms): array
    {
        $names = ['PS5' => 'PlayStation 5', 'PS4' => 'PlayStation 4'];

        $out = collect($platforms)->map(fn (string $p) => $names[$p] ?? $p)->filter()->unique()->values()->all();

        return $out ?: ['PlayStation'];
    }
}
