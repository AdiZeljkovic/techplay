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
     * The redirects the site may follow.
     *
     * Two published articles could not be opened for most of 2026: the title
     * was changed and changed back, and each address sent the reader to the
     * other. So a row never stands in front of a published article, and a row
     * that leads back to itself is left out.
     *
     * @return Collection<int, self>
     */
    public static function inForce(): Collection
    {
        $rows = self::where('is_active', true)->get(['source_url', 'target_url', 'status_code']);
        $taken = self::addressesInUse($rows->pluck('source_url')->all());

        $rows = $rows->reject(fn (self $row) => in_array($row->source_url, $taken, true));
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
     * Which of these addresses a published article answers at.
     *
     * @param  list<string>  $addresses
     * @return list<string>
     */
    public static function addressesInUse(array $addresses): array
    {
        $slugs = [];

        foreach ($addresses as $address) {
            if (preg_match('#^/('.implode('|', array_keys(self::SECTIONS)).')/([^/]+)$#', $address, $m)) {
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
