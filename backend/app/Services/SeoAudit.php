<?php

namespace App\Services;

use App\Filament\Components\Desk;
use App\Models\AnalyticsBreakdown;
use App\Models\Article;
use App\Models\Guide;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Every published piece through `SeoCheck`, and what one piece cannot know about
 * itself: who links to it, and who else goes after its phrase.
 *
 * Worked out whole and kept for ten minutes, not stored in columns. 880 pieces
 * take under a second, a change to the rules is in the list at once, and
 * nothing can drift from the score the editor shows.
 */
class SeoAudit
{
    private const KEY = 'seo.audit.v1';

    /** Readers are counted over this long: what is being found now. */
    public const DAYS = 90;

    /** A review or a guide nobody has opened for this long may be wrong by now. */
    public const MONTHS = 12;

    /** The problems the page filters by, and the checks each one covers. */
    public const PROBLEMS = [
        'title' => ['Title', ['title', 'phrase_title']],
        'description' => ['Description', ['description', 'phrase_description']],
        'phrase' => ['Shared phrase', ['phrase']],
        'incoming' => ['Nobody links to it', ['incoming']],
        'links' => ['Leads nowhere', ['links']],
        'headings' => ['Subheadings', ['headings']],
        'sources' => ['No source', ['sources']],
        'cover' => ['Pictures', ['cover', 'pictures']],
        'old' => ['Due for a look', ['old']],
    ];

    public static function forget(): void
    {
        Cache::forget(self::KEY);
    }

    /**
     * What would gain most first: the marks a piece is missing, weighed by how
     * many people find it already.
     *
     * @return array<int, array{key: string, kind: string, score: int, readers: int, title: string, published: string|null, problems: array<int, array{id: string, tone: string, label: string}>}>
     */
    public static function rows(): array
    {
        return Cache::remember(self::KEY, 600, fn (): array => static::work());
    }

    /** @return array<int, array<string, mixed>> */
    private static function work(): array
    {
        $readers = AnalyticsBreakdown::query()->where('kind', 'page')
            ->where('day', '>=', today()->subDays(self::DAYS - 1)->toDateString())
            ->groupBy('value')->selectRaw('value, sum(visitors) as readers')->pluck('readers', 'value');
        $widths = DB::table('media')->whereNotNull('width')->pluck('width', 'path');
        $disk = app(ImageDimensionService::class);

        // First who uses which phrase, and which of them was read most since it
        // came out; of two nobody read, the newer. `OwnLinks::rivals()` picks the same.
        $ever = AnalyticsBreakdown::query()->where('kind', 'page')->groupBy('value')->selectRaw('value, sum(visitors) as readers')->pluck('readers', 'value');
        $phrases = [];
        foreach (static::pieces(['focus_keyword']) as $piece) {
            if (($phrase = static::phrase($piece)) !== '' && $path = Readers::path($piece)) {
                $phrases[$phrase][$path] = [(int) ($ever[$path] ?? 0), (string) $piece->published_at];
            }
        }
        array_walk($phrases, fn (array &$users) => uasort($users, fn (array $a, array $b): int => $b <=> $a));

        $rows = [];
        $linked = [];
        $listed = array_merge(...array_column(self::PROBLEMS, 1));
        $own = ['excerpt', 'content', 'focus_keyword', 'related_phrases', 'featured_image_url', 'featured_image_width', 'is_noindex', 'content_updated_at', 'seo_checked_at'];

        foreach (static::pieces($own, ['meta_title', 'meta_description', 'featured_image_alt'], ['seo_title', 'seo_description']) as $piece) {
            $path = Readers::path($piece);
            if ($path === null) {
                continue;
            }

            $leads = static::leadsTo((string) $piece->content, $path);
            foreach ($leads as $to) {
                $linked[$to] = true;
            }

            // Kept out of Google on purpose. Its links still count for the others.
            if ($piece->is_noindex) {
                continue;
            }

            $users = $phrases[static::phrase($piece)] ?? [];
            $main = array_key_first($users);
            $guide = $piece instanceof Guide;
            $cover = $piece->featured_image_url;

            $result = SeoCheck::run([
                'kind' => Desk::of($piece)['path'],
                'title' => $piece->title,
                'slug' => $piece->slug,
                'excerpt' => $piece->excerpt,
                'content' => $piece->content,
                'meta_title' => $guide ? $piece->seo_title : $piece->meta_title,
                'meta_description' => $guide ? $piece->seo_description : $piece->meta_description,
                'focus_keyword' => $piece->focus_keyword,
                'related_phrases' => $piece->related_phrases,
                'featured_image_url' => $cover,
                'featured_image_alt' => $guide ? null : $piece->featured_image_alt,
                'takes_alt' => ! $guide,
                'is_noindex' => $piece->is_noindex,
                'is_live' => true,
                'cover_width' => $piece->featured_image_width ?? $widths[$disk->toDiskPath((string) $cover)] ?? null,
                'rivals' => max(0, count($users) - 1),
                'is_main' => $main === $path,
                'main' => $main === null || $main === $path ? null : ['title' => '', 'linked' => in_array($main, $leads, true)],
            ]);

            $seen = collect([$piece->seo_checked_at, $piece->content_updated_at, $piece->published_at])->filter()->max();

            $rows[] = [
                'key' => ($guide ? 'guide-' : 'article-').$piece->getKey(),
                'path' => $path,
                'kind' => $guide ? 'guides' : $piece->category->type,
                'score' => $result['score'],
                'readers' => (int) ($readers[$path] ?? 0),
                'title' => (string) $piece->title,
                'published' => $piece->published_at?->toDateString(),
                'seen' => ($guide || $piece->category->type === 'reviews') && $seen && Carbon::parse($seen)->lt(now()->subMonths(self::MONTHS)) ? Carbon::parse($seen)->toDateString() : null,
                // What can still be mended: not an address that is already out.
                'problems' => collect($result['checks'])->where('tone', '!=', 'good')->whereIn('id', $listed)->map(fn (array $check): array => ['id' => $check['id'], 'tone' => $check['tone'], 'label' => $check['label']])->values()->all(),
            ];
        }

        foreach ($rows as &$row) {
            if (! isset($linked[$row['path']])) {
                $row['problems'][] = ['id' => 'incoming', 'tone' => 'warn', 'label' => 'No other piece leads here'];
            }
            if ($row['seen']) {
                $row['problems'][] = ['id' => 'old', 'tone' => 'warn', 'label' => 'Not looked at since '.Carbon::parse($row['seen'])->format('F Y')];
            }
            usort($row['problems'], fn (array $a, array $b): int => ($a['tone'] === 'bad' ? 0 : 1) <=> ($b['tone'] === 'bad' ? 0 : 1));
        }
        unset($row);

        usort($rows, fn (array $a, array $b): int => static::gain($b) <=> static::gain($a));

        return $rows;
    }

    private static function gain(array $row): float
    {
        return (100 - $row['score'] + 5) * sqrt($row['readers'] + 1);
    }

    private static function phrase(Model $piece): string
    {
        return mb_strtolower(trim((string) $piece->focus_keyword));
    }

    /** @return array<int, string> the pieces of ours a text leads to, as addresses */
    public static function leadsTo(string $html, ?string $self = null): array
    {
        preg_match_all('~href="(?:https?://[^/"]+)?(/(?:news|reviews|hardware|guides)/[a-z0-9-]+)(?=["/?#])~i', $html, $found);

        return array_values(array_diff(array_unique($found[1]), [$self]));
    }

    /**
     * Both tables, a hundred at a time: the texts together are several megabytes.
     *
     * @return \Generator<int, Article|Guide>
     */
    private static function pieces(array $columns, array $ofArticles = [], array $ofGuides = []): \Generator
    {
        $always = ['id', 'slug', 'title', 'status', 'published_at'];

        yield from Article::query()->select([...$always, 'category_id', ...$columns, ...$ofArticles])
            ->with('category:id,type')->where('status', 'published')->lazyById(100);

        yield from Guide::query()->select([...$always, ...$columns, ...$ofGuides])
            ->where('status', 'published')->lazyById(100);
    }
}
