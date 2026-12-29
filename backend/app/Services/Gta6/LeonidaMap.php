<?php

namespace App\Services\Gta6;

use App\Models\GtaMapSpot;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * The data behind /gta6/map.
 *
 * Open GTA 6 Map (github.com/fbritoferreira/gta6), CC BY 4.0: positions, names
 * and descriptions, which may be used commercially with a visible credit. Its
 * screenshots are Rockstar's and are not covered, so none are taken.
 */
class LeonidaMap
{
    public const SOURCE = 'https://gta6.fbritoferreira.com/data';

    private const CACHE = 'gta6.map.v1';

    /** What the frontend draws a pin for. Anything newer lands under "other". */
    private const KINDS = [
        'flamingo', 'card', 'scoop', 'waink', 'magazine', 'meditation', 'underwater', 'playlist', 'hoop', 'bret', 'stunt', 'race',
        'drone', 'range', 'arcade', 'gang', 'bank', 'smash', 'store', 'fence', 'kittylab', 'loot', 'doubloon', 'watch', 'clothing',
        'easteregg', 'other', 'package', 'meteorite', 'treasure', 'bottle', 'bookswap', 'mural', 'streetart', 'vehicle', 'bridge',
        'knife', 'basejump', 'fishing', 'hunting', 'event', 'safe', 'towatm', 'payday', 'weapon', 'safehouse', 'shop', 'food',
        'hotel', 'transport', 'civic', 'leisure', 'nature', 'building',
    ];

    /** Today's data from the source. */
    public function download(): int
    {
        $get = fn (string $file) => Http::timeout(60)->retry(2, 2000)->withUserAgent('TechPlay map sync')->get(self::SOURCE."/{$file}.json")->throw()->json();

        return $this->store($get('locations') ?? [], $get('places') ?? []);
    }

    /** The copy that ships with the code. */
    public function snapshot(): int
    {
        $data = json_decode((string) gzdecode((string) file_get_contents(database_path('data/gta6_map.json.gz'))), true);

        return $this->store($data['locations'] ?? [], $data['places'] ?? []);
    }

    /**
     * @param  array<int, array<string, mixed>>  $locations  collectibles, activities and services
     * @param  array<int, array<string, mixed>>  $places  named buildings and the real ones behind them
     */
    public function store(array $locations, array $places): int
    {
        $rows = $this->merge($locations, $places);
        $had = GtaMapSpot::count();

        // A map that lost a fifth of its pins overnight is a broken download, not news.
        if ($rows === [] || count($rows) < $had * 0.8) {
            throw new RuntimeException('The map source returned '.count($rows)." places, and we hold {$had}. Nothing was changed.");
        }

        DB::transaction(function () use ($rows) {
            foreach (array_chunk(array_values($rows), 500) as $chunk) {
                GtaMapSpot::upsert($chunk, ['key'], ['kind', 'type', 'name', 'description', 'area', 'real_place', 'edition', 'x', 'y']);
            }

            GtaMapSpot::query()->pluck('key')->diff(array_keys($rows))->chunk(500)
                ->each(fn ($gone) => GtaMapSpot::whereIn('key', $gone)->delete());
        });

        Cache::forget(self::CACHE);

        return count($rows);
    }

    /**
     * Everything the page needs in one answer. Eleven thousand pins travel as
     * lists, not objects: key, kind, type, name, x, y, area, description, real place, edition.
     *
     * @return array{updated: ?string, counts: array<string, int>, spots: array<int, array<int, mixed>>}
     */
    public function all(): array
    {
        return Cache::remember(self::CACHE, now()->addDay(), function () {
            $spots = GtaMapSpot::orderBy('kind')->orderBy('name')->orderBy('id')->get();

            return [
                'updated' => $spots->max('updated_at')?->toDateString(),
                'counts' => $spots->countBy('kind')->all(),
                'spots' => $spots->map(fn (GtaMapSpot $s) => [
                    $s->key, $s->kind, $s->type, $s->name, $s->x, $s->y, $s->area ?? '', $s->description ?? '', $s->real_place ?? '', $s->edition ?? '',
                ])->all(),
            ];
        });
    }

    /**
     * How many pins of one kind carry each name, as whole words: "Jugular" is also on "Ocelot Jugular (garage)".
     * The map's search does the same to a name in quotes, so the number and what a link opens agree.
     *
     * @param  iterable<string>  $names
     * @return array<string, int>
     */
    public function tally(string $kind, iterable $names): array
    {
        $pins = GtaMapSpot::where('kind', $kind)->pluck('name')->implode("\n");
        $count = [];
        foreach ($names as $name) {
            $word = '(?<![\p{L}\p{N}])'.preg_quote($name, '/').'(?![\p{L}\p{N}])';
            $count[$name] = (int) preg_match_all("/^.*{$word}.*$/imu", $pins);
        }

        return $count;
    }

    /** @return array<string, array<string, mixed>> */
    private function merge(array $locations, array $places): array
    {
        $rows = [];
        $seen = [];

        foreach ($locations as $spot) {
            if ($row = $this->row($spot)) {
                $rows[$row['key']] = $row;
                $seen[$this->plain($row['name'])][] = $row;
            }
        }

        foreach ($places as $spot) {
            if (! ($row = $this->row($spot)) || isset($rows[$row['key']])) {
                continue;
            }

            // The same shop is often in both files, a step apart. It is one pin, and it keeps the place's
            // key: links to it, what players ticked off and its game/real-life photos all hang on that key.
            $twin = $rows[$spot['same_as'] ?? ''] ?? null;

            foreach ($seen[$this->plain($row['name'])] ?? [] as $near) {
                $twin ??= hypot($near['x'] - $row['x'], $near['y'] - $row['y']) <= 1.2 ? ($rows[$near['key']] ?? null) : null;
            }

            if ($twin) {
                unset($rows[$twin['key']]);
                $rows[$row['key']] = ['key' => $row['key']] + array_filter($twin, fn ($v) => $v !== null && $v !== '') + $row;
            } elseif (empty($spot['same_as'])) {
                $rows[$row['key']] = $row;
            }
        }

        return $rows;
    }

    /** @return array<string, mixed>|null */
    private function row(array $spot): ?array
    {
        $key = (string) ($spot['id'] ?? '');
        $name = $this->text($spot['name'] ?? '');
        $x = $spot['x'] ?? null;
        $y = $spot['y'] ?? null;

        if (! preg_match('/^[A-Za-z0-9_-]{1,60}$/', $key) || $name === '' || ! is_numeric($x) || ! is_numeric($y) || $x < 0 || $x > 1024 || $y < 0 || $y > 1024) {
            return null;
        }

        return [
            'key' => $key,
            'kind' => in_array($spot['kind'] ?? null, self::KINDS, true) ? $spot['kind'] : 'other',
            'type' => mb_substr($this->text($spot['type'] ?? ''), 0, 60),
            'name' => mb_substr($name, 0, 255),
            'description' => mb_substr($this->text($spot['description'] ?? ''), 0, 1000) ?: null,
            'area' => mb_substr($this->text($spot['area'] ?? ''), 0, 255) ?: null,
            'real_place' => mb_substr($this->text($spot['real_life'] ?? ''), 0, 255) ?: null,
            'edition' => ($spot['edition'] ?? '') === 'ultimate' ? 'ultimate' : null,
            'x' => round((float) $x, 3),
            'y' => round((float) $y, 3),
        ];
    }

    /** Plain text. The source's "members" are its own contributors, on our page they are players. */
    private function text(mixed $value): string
    {
        $text = html_entity_decode(strip_tags(is_string($value) ? $value : ''), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = preg_replace(['/\b([Aa]|[Oo]ne) member\b/u', '/\bMembers\b/u', '/\bmembers (?=report|say|found|got|confirm|note)/u'], ['$1 player', 'Players', 'players '], $text) ?? $text;

        return trim(preg_replace('/\s+/u', ' ', $text) ?? $text);
    }

    private function plain(string $name): string
    {
        return preg_replace('/[^a-z0-9]/', '', mb_strtolower($name)) ?? $name;
    }
}
