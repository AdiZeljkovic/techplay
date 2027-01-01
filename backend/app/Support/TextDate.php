<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Model;

/**
 * Stamps `content_updated_at` when a published piece has really been rewritten.
 *
 * Google asks for a new date only when there is something new to read, and stops
 * believing a site that moves its dates for nothing. A corrected typo, a new
 * cover, an added link or a pin to the homepage is not a new text; a paragraph is.
 */
class TextDate
{
    /** Words that have to come or go before it counts as a new text. */
    private const WORDS = 8;

    private const FIELDS = ['title', 'excerpt', 'content', 'steps', 'review_data'];

    public static function stamp(Model $piece): void
    {
        $wasOut = $piece->exists && $piece->getOriginal('status') === 'published';

        if (! $wasOut || $piece->status !== 'published' || ! $piece->isDirty([...self::FIELDS, 'review_score'])) {
            return;
        }

        if ($piece->isDirty('review_score') || static::distance(static::words($piece, old: true), static::words($piece)) >= self::WORDS) {
            $piece->content_updated_at = now();
        }
    }

    /** @return array<string, int> every word and how often it stands there */
    private static function words(Model $piece, bool $old = false): array
    {
        $text = '';

        foreach (self::FIELDS as $field) {
            $value = $old ? $piece->getOriginal($field) : $piece->getAttribute($field);
            $value = is_array($value) ? $value : [$value];
            array_walk_recursive($value, function (mixed $part) use (&$text): void {
                $text .= ' '.(is_scalar($part) ? $part : '');
            });
        }

        // The line `OwnLinks` adds under a text is a link, not writing.
        $text = preg_replace(['~<p>Read more: <a\b.*?</p>~s', '/<[^>]*>/'], ' ', $text);
        $text = mb_strtolower(html_entity_decode((string) $text, ENT_QUOTES | ENT_HTML5));

        return array_count_values(preg_split('/[^\p{L}\p{N}]+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: []);
    }

    /**
     * @param  array<string, int>  $before
     * @param  array<string, int>  $after
     */
    private static function distance(array $before, array $after): int
    {
        $missing = fn (array $from, array $in): int => array_sum(array_map(
            fn (int $count, string|int $word): int => max(0, $count - ($in[$word] ?? 0)), $from, array_keys($from)));

        return max($missing($before, $after), $missing($after, $before));
    }
}
