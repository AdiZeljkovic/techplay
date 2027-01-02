<?php

namespace App\Filament\Components;

use Illuminate\Support\HtmlString;

/**
 * A stored key as somebody would say it: `games_completed` → "Games completed".
 *
 * Statuses and types were printed straight from their columns, so one list said
 * "approved", the next "Published", and a third "ratings_count".
 */
class Words
{
    public static function from(?string $key): string
    {
        return ucfirst(str_replace(['_', '-'], ' ', (string) $key));
    }

    /** What a member typed, as they typed it: it is kept with its quotes as entities. */
    public static function typed(?string $kept): string
    {
        return html_entity_decode((string) $kept, ENT_QUOTES | ENT_HTML5);
    }

    /**
     * The line of small facts under a name in a list. Each piece is already
     * safe to print; empty ones are left out.
     *
     * @param  array<int, string|null>  $pieces
     */
    public static function meta(array $pieces): HtmlString
    {
        return new HtmlString(implode('<span class="tp-meta-dot">·</span>', array_filter($pieces, filled(...))));
    }

    public static function mark(string $word): string
    {
        return '<span class="tp-mark">'.e($word).'</span>';
    }

    /**
     * Facts to read and not to change, each under its own label.
     *
     * @param  array<string, string|HtmlString|null>  $facts
     */
    public static function facts(array $facts): HtmlString
    {
        $rows = '';

        foreach (array_filter($facts, filled(...)) as $label => $fact) {
            $rows .= '<div><dt>'.e($label).'</dt><dd>'.e($fact).'</dd></div>';
        }

        return new HtmlString('<dl class="tp-record">'.$rows.'</dl>');
    }

    /** A way from one record to another, in the same tab unless it leaves the panel. */
    public static function link(?string $url, string $text, bool $out = false): HtmlString
    {
        return new HtmlString($url
            ? '<a class="tp-link" href="'.e($url).'"'.($out ? ' target="_blank" rel="noopener"' : '').'>'.e($text).'</a>'
            : e($text));
    }
}
