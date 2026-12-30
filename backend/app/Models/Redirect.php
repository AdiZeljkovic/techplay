<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class Redirect extends Model
{
    protected $fillable = [
        'source_url',
        'target_url',
        'status_code',
        'hits',
        'is_active',
        'note',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'status_code' => 'integer',
        'hits' => 'integer',
    ];

    /** The site's folder => the category types whose articles live in it. */
    private const SECTIONS = [
        'news' => ['news'],
        'reviews' => ['review', 'reviews'],
        'hardware' => ['tech', 'hardware'],
        'guides' => ['guide', 'guides'],
    ];

    /**
     * What the site builds in: every active row except the address of a single
     * article, which is answered live by follow(), and any row that leads back
     * to itself.
     *
     * Articles are left out because a row built in stands in front of the page.
     * Two published articles could not be opened for most of 2026: the title
     * was changed and changed back, and each address sent the reader to the
     * other.
     *
     * @return Collection<int, self>
     */
    public static function inForce(): Collection
    {
        $rows = self::where('is_active', true)->get(['source_url', 'target_url', 'status_code'])
            ->reject(fn (self $row) => preg_match(self::article(), $row->source_url) === 1);
        $next = $rows->pluck('target_url', 'source_url')->all();

        return $rows->reject(function (self $row) use ($next) {
            $seen = [];

            for ($at = $row->source_url; isset($next[$at]); $at = $next[$at]) {
                if (isset($seen[$at])) {
                    return true;
                }

                $seen[$at] = true;
            }

            return false;
        })->values();
    }

    /**
     * Where an address with nothing on it leads now, through as many renames
     * as it took. Null when there is no row for it, or only a circle.
     *
     * @return array{to: string, permanent: bool}|null
     */
    public static function follow(string $address): ?array
    {
        $at = $address;
        $permanent = true;
        $seen = [];

        while (! isset($seen[$at])) {
            $seen[$at] = true;
            $row = self::where('source_url', $at)->where('is_active', true)->first();

            if (! $row) {
                return $at === $address ? null : ['to' => $at, 'permanent' => $permanent];
            }

            $permanent = $permanent && in_array($row->status_code, [301, 308], true);
            $at = $row->target_url;

            if (self::addressesInUse([$at]) !== []) {
                return ['to' => $at, 'permanent' => $permanent];
            }
        }

        return null;
    }

    /**
     * Whether the site can build this rule in.
     *
     * Next compiles every active row into its router, and the router reads
     * ":", "(", "*", "+" and "{" in either address as a pattern. One it cannot
     * parse fails the whole build, so a single typed character in this table
     * could stop a deploy. A rule is plain addresses or it is not saved;
     * next.config.ts leaves out whatever got here some other way.
     */
    public static function plain(string $source, string $target): bool
    {
        $path = '#^/[A-Za-z0-9/_.~%-]*$#';
        $pattern = '/[:()*+{}]/';

        if (preg_match($path, '/'.ltrim($source, '/')) !== 1) {
            return false;
        }

        if (! Str::startsWith($target, 'http')) {
            $target = '/'.ltrim($target, '/');

            return preg_match($path, (string) strtok($target, '?#')) === 1 && preg_match($pattern, $target) !== 1;
        }

        $at = parse_url($target);

        return is_array($at) && ($at['scheme'] ?? '') === 'https' && isset($at['host'])
            && preg_match('#^(/[A-Za-z0-9/_.~%-]*)?$#', $at['path'] ?? '') === 1
            && preg_match($pattern, ($at['query'] ?? '').($at['fragment'] ?? '')) !== 1;
    }

    /** An article moved. What pointed away from its new address goes. */
    public static function moved(string $from, string $to): void
    {
        self::where('source_url', $to)->delete();

        self::updateOrCreate(
            ['source_url' => $from],
            ['target_url' => $to, 'status_code' => 301, 'is_active' => true, 'note' => 'Auto: slug change'],
        );
    }

    /** The address of a single article: a section's folder and one name. */
    private static function article(): string
    {
        return '#^/('.implode('|', array_keys(self::SECTIONS)).')/([^/]+)$#';
    }

    /**
     * Which of these addresses a published article answers at.
     *
     * @param  list<string>  $addresses
     * @return list<string>
     */
    public static function addressesInUse(array $addresses): array
    {
        $slugs = [];

        foreach ($addresses as $address) {
            if (preg_match(self::article(), $address, $m)) {
                $slugs[$address] = [$m[1], $m[2]];
            }
        }

        if ($slugs === []) {
            return [];
        }

        $types = Article::where('status', 'published')
            ->whereIn('slug', array_column($slugs, 1))
            ->with('category:id,type')
            ->get(['id', 'slug', 'category_id'])
            ->mapWithKeys(fn (Article $article) => [$article->slug => $article->category?->type]);

        return array_keys(array_filter(
            $slugs,
            fn (array $at) => in_array($types[$at[1]] ?? null, self::SECTIONS[$at[0]], true),
        ));
    }

    // Auto-format source_url to start with / and remove trailing slash
    public function setSourceUrlAttribute($value)
    {
        $this->attributes['source_url'] = '/'.ltrim(rtrim($value, '/'), '/');
    }

    // Auto-format target_url to start with / if it's relative
    public function setTargetUrlAttribute($value)
    {
        if (Str::startsWith($value, 'http')) {
            $this->attributes['target_url'] = $value;
        } else {
            $this->attributes['target_url'] = '/'.ltrim(rtrim($value, '/'), '/');
        }
    }
}
