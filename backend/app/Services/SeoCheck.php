<?php

namespace App\Services;

use App\Support\Copy;
use Illuminate\Support\Str;

/**
 * What a piece looks like to a search engine, and what would make it stronger.
 *
 * Every check is about something a reader or Google actually meets: the line in
 * the results, the address, the first paragraph, the picture. Measured on the
 * 172 pieces of the last three months of 2026, the checker this replaces gave
 * good marks while 50 of them carried a headline cut in half as their search
 * title, 45 had a cover too small for Discover, and 149 led to no other page of
 * ours. It looked at none of the three.
 *
 * Data in, data out. Nothing here reads the database or draws anything, so the
 * marks can be tested as plain arrays.
 */
class SeoCheck
{
    /** About what fits on Google's line before it is cut. */
    public const TITLE = 60;

    public const DESCRIPTION = 160;

    /** Discover shows a large picture from this width up. */
    public const COVER_WIDTH = 1200;

    private const LIMITS = ['phrase' => 10, 'title' => 15, 'phrase_title' => 15, 'phrase_opening' => 5, 'phrase_description' => 5, 'phrase_address' => 5, 'description' => 10, 'length' => 5, 'headings' => 10, 'links' => 10, 'cover' => 10];

    /**
     * @param  array<string, mixed>  $state
     * @return array{score: int, started: bool, checks: array<int, array{id: string, tone: string, label: string, hint: string|null}>}
     */
    public static function run(array $state): array
    {
        $title = trim((string) ($state['title'] ?? ''));
        $content = (string) ($state['content'] ?? '');
        $words = Copy::words($content);
        $phrase = trim((string) ($state['focus_keyword'] ?? ''));
        $shown = static::title($title, $state['meta_title'] ?? null);
        $description = static::description($state['excerpt'] ?? null, $state['meta_description'] ?? null);

        $checks = [];
        $score = 0;
        $add = function (string $id, string $tone, string $label, ?string $hint = null, ?float $share = null) use (&$checks, &$score): void {
            $checks[] = ['id' => $id, 'tone' => $tone, 'label' => $label, 'hint' => $hint];
            $score += (int) round((self::LIMITS[$id] ?? 0) * ($share ?? ($tone === 'good' ? 1 : 0)));
        };

        if ($state['is_noindex'] ?? false) {
            $add('hidden', 'bad', 'Hidden from search engines', 'The switch under More keeps this page out of Google.');
        }

        // ── the phrase it should be found by ────────────────────────────────
        $rivals = (int) ($state['rivals'] ?? 0);
        match (true) {
            $phrase === '' => $add('phrase', 'bad', 'No search phrase', 'Write what somebody would type into Google to find this. Four more checks use it.'),
            $rivals >= 3 => $add('phrase', 'warn', "{$rivals} of our pieces already use “{$phrase}”", 'They compete with each other. Add what is new here, such as a date, a platform or a name.', 0.5),
            default => $add('phrase', 'good', "Search phrase: {$phrase}"),
        };

        // ── the line in the results ─────────────────────────────────────────
        $length = mb_strlen($shown);
        match (true) {
            $length === 0 => $add('title', 'bad', 'No headline yet'),
            $length > self::TITLE + 10 => $add('title', 'warn', "Google will cut the title ({$length} characters)", 'It shows about '.self::TITLE.'. Write a shorter SEO title; the headline stays as it is on the site.', 0.5),
            $length < 25 => $add('title', 'warn', "Short title ({$length} characters)", 'There is room to say what is new.', 0.6),
            default => $add('title', 'good', "Title fits in search ({$length} characters)"),
        };

        if ($phrase !== '' && $shown !== '') {
            match (true) {
                static::has(mb_substr($shown, 0, self::TITLE), $phrase) => $add('phrase_title', 'good', 'Phrase is in the title'),
                static::has($shown, $phrase) => $add('phrase_title', 'warn', 'Phrase comes late in the title', 'Google may cut it off. Move it towards the start.', 0.5),
                default => $add('phrase_title', 'bad', 'Phrase is not in the title', 'This is the strongest place for it.'),
            };
        }

        $length = mb_strlen($description);
        match (true) {
            $length === 0 => $add('description', 'bad', 'No description', 'Write the standfirst; search uses it.'),
            static::stopsShort($description) => $add('description', 'warn', 'Description stops in the middle of a sentence', 'End it with a full stop.', 0.4),
            $length > self::DESCRIPTION + 10 => $add('description', 'warn', "Google will cut the description ({$length} characters)", 'It shows about '.self::DESCRIPTION.'. A shorter one can be written below.', 0.6),
            $length < 90 => $add('description', 'warn', "Short description ({$length} characters)", 'Google shows about '.self::DESCRIPTION.'.', 0.6),
            default => $add('description', 'good', "Description fits ({$length} characters)"),
        };

        if ($phrase !== '') {
            if ($description !== '') {
                static::has($description, $phrase)
                    ? $add('phrase_description', 'good', 'Phrase is in the description')
                    : $add('phrase_description', 'warn', 'Phrase is not in the description', 'Google prints the searched words in bold there.');
            }

            static::has(str_replace('-', ' ', (string) ($state['slug'] ?? '')), $phrase)
                ? $add('phrase_address', 'good', 'Phrase is in the address')
                : $add('phrase_address', 'warn', 'Phrase is not in the address', ($state['is_live'] ?? false) ? 'The page is already out, so leave the address as it is.' : 'Change it before publishing.');
        }

        // ── the text ────────────────────────────────────────────────────────
        if ($words === 0) {
            $add('length', 'bad', 'No text yet');
        } else {
            if ($phrase !== '') {
                static::has(static::opening($content), $phrase)
                    ? $add('phrase_opening', 'good', 'Phrase is in the opening')
                    : $add('phrase_opening', 'warn', 'Phrase is not in the first hundred words', 'Say early what the piece is about.');
            }

            $words >= 250
                ? $add('length', 'good', "{$words} words")
                : $add('length', 'warn', "{$words} words", 'Fine for a short story, if it says something the others do not.', 0.5);

            preg_match('/<h([1-6])\b/i', $content, $first);
            match (true) {
                $words < 300 && $first === [] => $add('headings', 'good', 'Short enough to do without subheadings'),
                $first === [] => $add('headings', 'bad', 'No subheadings', 'Break the text up with an H2 every few paragraphs.'),
                $first[1] !== '2' => $add('headings', 'warn', "The first subheading is an H{$first[1]}", 'Start with H2. H3 belongs under one.', 0.4),
                default => $add('headings', 'good', 'Subheadings are in order'),
            };

            static::ownLinks($content) > 0
                ? $add('links', 'good', 'Leads to other pages of ours')
                : $add('links', 'bad', 'No link to our own pages', 'They keep the reader here and show Google what belongs together. Add one from the list below.');

            $bare = preg_match_all('/<img\b(?![^>]*\balt="[^"]*\S[^"]*")[^>]*>/i', $content);
            if ($bare > 0) {
                $add('pictures', 'warn', $bare === 1 ? 'A picture in the text has no alt text' : "{$bare} pictures in the text have no alt text", 'Click the picture in the text to describe it.');
            }
        }

        // ── the cover ───────────────────────────────────────────────────────
        $alt = trim((string) ($state['featured_image_alt'] ?? ''));
        $width = $state['cover_width'] ?? null;
        match (true) {
            blank($state['featured_image_url'] ?? null) => $add('cover', 'bad', 'No cover', 'Discover, the lists and every share use it.'),
            $width !== null && $width < self::COVER_WIDTH => $add('cover', 'warn', "Cover is {$width} pixels wide", 'Google Discover shows it large from '.self::COVER_WIDTH.' up. Use a bigger one.', 0.4),
            $alt === '' && ($state['takes_alt'] ?? true) => $add('cover', 'warn', 'Cover has no alt text', 'Say what is in the picture, in the field under it.', 0.6),
            default => $add('cover', 'good', 'Cover is in order'),
        };

        return ['score' => min(100, $score), 'started' => $title !== '' || $words > 0, 'checks' => $checks];
    }

    /**
     * The title search is given: the one written for it, or the headline.
     *
     * A button in this panel used to fill the SEO title by cutting the headline
     * at sixty characters, which left "Johnny Depp is reportedly returning as
     * Jack Sparrow in". One that is only the start of the headline says less
     * than the headline does, so the headline is used. The site does the same
     * (`frontend/lib/searchCopy.ts`).
     */
    public static function title(?string $headline, ?string $written): string
    {
        $headline = trim((string) $headline);
        $written = trim((string) $written);

        return $written === '' || static::isStartOf($written, $headline) ? $headline : $written;
    }

    public static function description(?string $standfirst, ?string $written): string
    {
        $standfirst = Str::squish((string) $standfirst);
        $written = Str::squish((string) $written);

        return $written === '' || static::isStartOf($written, $standfirst) ? $standfirst : $written;
    }

    /** Whether every word of the phrase is there. "GTA VI" answers to "gta 6". */
    public static function has(string $text, string $phrase): bool
    {
        $words = array_filter(explode(' ', static::flat($phrase)));
        $text = ' '.static::flat($text).' ';

        return $words !== [] && array_filter($words, fn (string $word): bool => ! str_contains($text, " {$word} ")) === [];
    }

    private static function isStartOf(string $part, string $whole): bool
    {
        [$part, $whole] = [static::flat($part), static::flat($whole)];

        return $part !== $whole && str_starts_with($whole, $part);
    }

    private static function flat(string $text): string
    {
        return app(ContentGameLinker::class)->comparable(Str::ascii(str_replace(['’', "'"], '', $text)));
    }

    private static function stopsShort(string $text): bool
    {
        return ! preg_match('/[.!?…:][”"’\')]*$/u', $text);
    }

    private static function opening(string $html): string
    {
        $text = html_entity_decode(strip_tags((string) preg_replace('/<[^>]*>/', ' ', $html)), ENT_QUOTES | ENT_HTML5);

        return Str::words(Str::squish($text), 100, '');
    }

    private static function ownLinks(string $html): int
    {
        $site = preg_quote((string) parse_url((string) config('app.site_url'), PHP_URL_HOST), '~');

        return (int) preg_match_all('~<a\b[^>]*href="(?:https?://(?:(?:www\.)?techplay\.gg|'.$site.')(?::\d+)?)?/(?!/)[^"]+"~i', $html);
    }
}
